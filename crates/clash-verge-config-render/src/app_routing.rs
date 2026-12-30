use crate::{BUILTIN_POLICIES, SeqMap};
use serde::{Deserialize, Serialize};
use serde_yaml_ng::{Mapping, Value};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum AppRoutingSource {
    Saved,
    Edit,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Mode {
    Only,
    Direct,
    Off,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    profile: String,
    mode: Mode,
    apps: Vec<Application>,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Application {
    #[serde(rename = "type")]
    kind: String,
    value: String,
    group: Option<String>,
}

fn valid_field(value: &str) -> bool {
    !value.is_empty() && value.trim() == value && !value.contains(',') && !value.contains(char::is_control)
}

fn process_condition(kind: &str, value: &str) -> String {
    if !value.contains(['(', ')']) {
        return format!("{kind},{value}");
    }
    let mut pattern = String::new();
    for ch in value.chars() {
        match ch {
            '(' => pattern.push_str(r"\x28"),
            ')' => pattern.push_str(r"\x29"),
            '\\' | '.' | '+' | '*' | '?' | '[' | ']' | '{' | '}' | '|' | '^' | '$' => {
                pattern.push('\\');
                pattern.push(ch);
            }
            _ => pattern.push(ch),
        }
    }
    format!("{kind}-REGEX,(?i)^{pattern}$")
}

fn any_condition(conditions: &[String]) -> String {
    if let [condition] = conditions {
        condition.clone()
    } else {
        format!("OR,(({}))", conditions.join("),("))
    }
}

fn outbound_name(outbound: &Value) -> Option<&str> {
    outbound.get("name")?.as_str()
}

fn proxy_outbounds(config: &Mapping) -> HashMap<&str, bool> {
    let nodes = config.get("proxies").and_then(Value::as_sequence).into_iter().flatten();
    let groups = config
        .get("proxy-groups")
        .and_then(Value::as_sequence)
        .into_iter()
        .flatten();
    let mut seen = HashSet::new();
    let mut excluded = HashSet::from(["GLOBAL", "DNS"]);
    excluded.extend(BUILTIN_POLICIES.iter().copied());
    for name in nodes.clone().chain(groups.clone()).filter_map(outbound_name) {
        if !seen.insert(name) {
            excluded.insert(name);
        }
    }
    let mut outbounds: HashMap<_, _> = nodes
        .filter_map(|node| {
            let udp = match node.get("type")?.as_str()? {
                "ss" | "ssr" | "socks5" | "vmess" | "vless" | "trojan" => {
                    node.get("udp").and_then(Value::as_bool) == Some(true)
                }
                "http" | "snell" | "hysteria" | "hysteria2" | "wireguard" | "tuic" | "ssh" | "mieru" | "anytls"
                | "masque" => false,
                _ => return None,
            };
            Some((outbound_name(node)?, udp))
        })
        .filter(|(name, _)| !excluded.contains(name))
        .collect();
    let groups = groups
        .filter(|group| {
            matches!(
                group.get("type").and_then(Value::as_str),
                Some("select" | "url-test" | "fallback" | "load-balance")
            ) && ![
                "use",
                "include-all",
                "include-all-proxies",
                "include-all-providers",
                "filter",
                "exclude-filter",
                "exclude-type",
            ]
            .iter()
            .any(|key| group.get(*key).is_some())
        })
        .collect::<Vec<_>>();
    loop {
        let count = outbounds.len();
        for group in &groups {
            let Some(name) = outbound_name(group) else { continue };
            if !excluded.contains(name)
                && !outbounds.contains_key(name)
                && let Some(members) = group.get("proxies").and_then(Value::as_sequence)
                && !members.is_empty()
                && let Some(udp) = members.iter().try_fold(true, |udp, member| {
                    let supports_udp = *outbounds.get(member.as_str()?)?;
                    Some(udp && supports_udp)
                })
            {
                let enabled = group
                    .get("disable-udp")
                    .is_none_or(|flag| flag.as_bool() == Some(false));
                outbounds.insert(name, udp && enabled);
            }
        }
        if count == outbounds.len() {
            return outbounds;
        }
    }
}

fn proxy_condition<'a>(rule: &'a str, proxies: &HashMap<&str, bool>) -> Option<(&'a str, Option<String>)> {
    let mut fields = rule.split(',').map(str::trim);
    let kind = fields.next()?;
    if kind == "MATCH" {
        let target = fields.next()?;
        let udp = *proxies.get(target)?;
        return fields
            .next()
            .is_none()
            .then(|| (target, (!udp).then(|| "(NETWORK,TCP)".to_owned())));
    }
    if !matches!(
        kind,
        "DOMAIN"
            | "DOMAIN-SUFFIX"
            | "DOMAIN-KEYWORD"
            | "DOMAIN-WILDCARD"
            | "GEOSITE"
            | "GEOIP"
            | "IP-CIDR"
            | "IP-CIDR6"
            | "IP-SUFFIX"
            | "IP-ASN"
            | "SRC-IP-CIDR"
            | "SRC-PORT"
            | "DST-PORT"
            | "NETWORK"
            | "RULE-SET"
    ) {
        return None;
    }
    let payload = fields.next()?;
    let target = fields.next()?;
    let udp = *proxies.get(target)?;
    if payload.contains(['(', ')']) || (!udp && kind == "NETWORK" && !payload.eq_ignore_ascii_case("tcp")) {
        return None;
    }
    let network = if udp || kind == "NETWORK" { "" } else { "(NETWORK,TCP)," };
    let mut condition = format!("{network}({kind},{payload}");
    for flag in fields {
        if !matches!(flag, "no-resolve" | "src") {
            return None;
        }
        condition.push(',');
        condition.push_str(flag);
    }
    condition.push(')');
    Some((target, Some(condition)))
}

impl SeqMap {
    pub fn seed_app_routing(&self, owner: &str, uid: &str, target: &str) -> Result<Option<String>, String> {
        let Some(data) = &self.app_routing else {
            return Ok(None);
        };
        let Ok(mut policy) = serde_yaml_ng::from_value::<Policy>(data.clone()) else {
            return Ok(None);
        };
        if owner.is_empty() || uid.is_empty() || owner == uid || policy.profile != owner || policy.apps.is_empty() {
            return Ok(None);
        }
        let Ok(original) = serde_yaml_ng::from_str::<Mapping>(target) else {
            return Ok(None);
        };
        if original.contains_key("app-routing") || serde_yaml_ng::from_str::<Self>(target).is_err() {
            return Ok(None);
        }
        policy.profile = uid.to_owned();
        for app in &mut policy.apps {
            app.group = None;
        }
        let json = serde_json::to_string(&policy).map_err(|e| e.to_string())?;
        let newline = if target.contains("\r\n") { "\r\n" } else { "\n" };
        let mut result = if target.trim_start().starts_with('{') && !target.contains('#') {
            if original.is_empty() {
                String::new()
            } else {
                serde_yaml_ng::to_string(&original)
                    .map_err(|e| e.to_string())?
                    .replace('\n', newline)
            }
        } else {
            target.to_owned()
        };
        if !result.is_empty() && !result.ends_with('\n') {
            result.push_str(newline);
        }
        result.push_str(&format!("app-routing: {json}{newline}"));
        let Ok(mut edited) = serde_yaml_ng::from_str::<Mapping>(&result) else {
            return Ok(None);
        };
        let expected = serde_yaml_ng::to_value(&policy).map_err(|e| e.to_string())?;
        if edited.remove("app-routing") != Some(expected) || edited != original {
            return Err("Cannot preserve existing rules when carrying over applications".into());
        }
        Ok(Some(result))
    }

    pub fn active_app_routing(&self) -> Option<&Value> {
        self.app_routing
            .as_ref()
            .filter(|data| data.get("mode").and_then(Value::as_str) != Some("off"))
    }

    pub fn apply_app_routing(&self, config: &mut Mapping, uid: &str, source: AppRoutingSource) -> Result<(), String> {
        let Some(data) = self.active_app_routing() else {
            return Ok(());
        };
        let policy: Policy = serde_yaml_ng::from_value(data.clone()).map_err(|e| e.to_string())?;
        if uid.is_empty() || policy.profile != uid {
            return Err("The app routing profile changed".into());
        }
        if policy.apps.is_empty() {
            return Err("App routing requires at least one process".into());
        }
        if config
            .get("find-process-mode")
            .and_then(Value::as_str)
            .is_some_and(|mode| mode.eq_ignore_ascii_case("off"))
        {
            if source == AppRoutingSource::Saved {
                return Ok(());
            }
            return Err("App routing requires process lookup".into());
        }
        let groups = config.get("proxy-groups").and_then(Value::as_sequence);
        let names: HashSet<_> = policy
            .apps
            .iter()
            .filter(|app| app.kind == "PROCESS-NAME")
            .map(|app| app.value.to_lowercase())
            .collect();
        let mut seen = HashSet::new();
        let mut managed = Vec::new();
        let mut exceptions = vec!["IN-TYPE,INNER".to_owned()];
        let mut bindings = Vec::<(String, Vec<String>)>::new();
        for app in policy.apps {
            let value = app.value;
            let kind = app.kind;
            #[cfg(windows)]
            let value = value.replace('/', "\\");
            let path = value.contains(['/', '\\']);
            if path
                && value
                    .rsplit(['/', '\\'])
                    .next()
                    .is_some_and(|name| names.contains(&name.to_lowercase()))
            {
                return Err("A process name overlaps an application path".into());
            }
            if !valid_field(&value)
                || !matches!((kind.as_str(), path), ("PROCESS-PATH", true) | ("PROCESS-NAME", false))
                || !seen.insert(value.to_lowercase())
            {
                return Err("Invalid or duplicate process in app routing".into());
            }
            match (&policy.mode, app.group) {
                (Mode::Off, _) => return Ok(()),
                (Mode::Direct, _) => managed.push(Value::from(format!("{kind},{value},DIRECT"))),
                (Mode::Only, Some(name)) => {
                    let available = valid_field(&name)
                        && name != "GLOBAL"
                        && !BUILTIN_POLICIES.contains(&name.as_str())
                        && groups
                            .into_iter()
                            .flatten()
                            .filter(|group| group.get("name").and_then(Value::as_str) == Some(name.as_str()))
                            .count()
                            == 1;
                    if !available && source == AppRoutingSource::Edit {
                        return Err(format!("App routing group unavailable: {name}"));
                    }
                    if !available {
                        managed.push(Value::from(format!("{kind},{value},REJECT")));
                        continue;
                    }
                    let condition = process_condition(&kind, &value);
                    exceptions.push(condition.clone());
                    if let Some((_, conditions)) = bindings.iter_mut().find(|(group, _)| group == &name) {
                        conditions.push(condition);
                    } else {
                        bindings.push((name, vec![condition]));
                    }
                }
                (Mode::Only, None) => exceptions.push(process_condition(&kind, &value)),
            }
        }
        if matches!(policy.mode, Mode::Only) {
            managed.push(Value::from(format!("NOT,(({})),DIRECT", any_condition(&exceptions))));
        }
        let rules = config
            .entry("rules".into())
            .or_insert_with(|| Value::Sequence(Vec::new()));
        let rules = rules.as_sequence_mut().ok_or("Expected a list of rules")?;
        if bindings.is_empty() {
            rules.splice(..0, managed);
            return Ok(());
        }
        let rules = std::mem::take(rules);
        let proxies = proxy_outbounds(config);
        let bindings = bindings
            .into_iter()
            .map(|(name, conditions)| (name, any_condition(&conditions)))
            .collect::<Vec<_>>();
        managed.reserve(rules.len());
        for rule in rules {
            if let Some((target, condition)) = rule.as_str().and_then(|text| proxy_condition(text, &proxies)) {
                for (name, process) in bindings.iter().filter(|(name, _)| name != target) {
                    let dispatch = match &condition {
                        Some(test) => format!("AND,(({process}),{test}),{name}"),
                        None => format!("{process},{name}"),
                    };
                    managed.push(dispatch.into());
                }
            }
            managed.push(rule);
        }
        config.insert("rules".into(), Value::Sequence(managed));
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn switching_profiles_keeps_processes_but_not_group_overrides() -> Result<(), Box<dyn std::error::Error>> {
        let from = extension()?;
        let original = "# Personal rules\r\nprepend: ['DOMAIN,lan.test,DIRECT']\r\nappend: []\r\ndelete: []\r\n";
        let edited = from
            .seed_app_routing("Work", "Home", original)?
            .ok_or("missing policy")?;
        assert!(edited.starts_with(original));
        let home: SeqMap = serde_yaml_ng::from_str(&edited)?;
        let data = home.active_app_routing().ok_or("inactive")?;
        assert_eq!(data["profile"], "Home");
        assert_eq!(data["apps"][0]["value"], r"C:\OpenAI\Codex.exe");
        assert_eq!(data["apps"][1]["value"], "chrome.exe");
        assert!(data["apps"][0]["group"].is_null());
        assert!(from.seed_app_routing("Work", "Home", &edited)?.is_none());
        assert!(from.seed_app_routing("Other", "Home", original)?.is_none());
        let mut config: Mapping = serde_yaml_ng::from_str("rules: ['GEOIP,CN,DIRECT', 'MATCH,HomeGroup']")?;
        home.apply_app_routing(&mut config, "Home", AppRoutingSource::Saved)?;
        let rules = config["rules"].as_sequence().ok_or("missing rules")?;
        assert!(
            rules[0]
                .as_str()
                .is_some_and(|r| r.starts_with("NOT,") && r.ends_with(",DIRECT"))
        );
        assert_eq!(rules[1], "GEOIP,CN,DIRECT");
        assert_eq!(rules[2], "MATCH,HomeGroup");
        Ok(())
    }

    #[test]
    fn explicit_opt_out_survives_another_switch() -> Result<(), Box<dyn std::error::Error>> {
        let mut from = extension()?;
        let cleared = "app-routing: {profile: Home, mode: off, apps: []}\n";
        assert!(from.seed_app_routing("Work", "Home", cleared)?.is_none());
        for mode in ["direct", "off"] {
            from.app_routing.as_mut().ok_or("missing policy")?["mode"] = Value::from(mode);
            let edited = from.seed_app_routing("Work", "Home", "prepend: []")?.ok_or("missing")?;
            let home: SeqMap = serde_yaml_ng::from_str(&edited)?;
            assert_eq!(home.active_app_routing().is_some(), mode == "direct");
            assert_eq!(home.app_routing.ok_or("missing policy")?["mode"], mode);
        }
        Ok(())
    }

    #[test]
    fn flow_rules_and_legacy_paused_settings_do_not_block_switches() -> Result<(), Box<dyn std::error::Error>> {
        let source = extension()?;
        for target in ["{}\n", "{prepend: [], append: [], delete: []}"] {
            let seeded = source.seed_app_routing("Work", "Home", target)?.ok_or("missing")?;
            let rules: SeqMap = serde_yaml_ng::from_str(&seeded)?;
            assert!(rules.active_app_routing().is_some());
        }
        let legacy: SeqMap = serde_yaml_ng::from_str("app-routing: {mode: off}")?;
        assert!(legacy.seed_app_routing("Work", "Home", "prepend: []")?.is_none());
        assert!(
            source
                .seed_app_routing("Work", "Home", "delete: {bad: value}")?
                .is_none()
        );
        Ok(())
    }

    fn extension() -> Result<SeqMap, serde_yaml_ng::Error> {
        serde_yaml_ng::from_str(
            r"
prepend: []
append: []
delete: []
app-routing:
  profile: Work
  mode: only
  apps:
    - {type: PROCESS-PATH, value: 'C:\OpenAI\Codex.exe', group: 'AI service'}
    - {type: PROCESS-NAME, value: chrome.exe, group: null}
",
        )
    }

    #[test]
    fn preserves_order_and_only_redirects_proven_proxy_outbounds() -> Result<(), String> {
        let policy = extension().map_err(|e| e.to_string())?;
        let mut config: Mapping = serde_yaml_ng::from_str(
            r"
proxies:
  - {name: Node, type: ss, udp: true}
  - {name: Local, type: direct}
proxy-groups:
  - {name: 'AI service', type: select, proxies: [Node]}
  - {name: Auto, type: url-test, proxies: [Node]}
  - {name: Remote, type: select, proxies: [Auto, Node]}
  - {name: Mixed, type: select, proxies: [Auto, DIRECT]}
  - {name: Alias, type: select, proxies: [Mixed]}
  - {name: Ads, type: select, proxies: [REJECT-DROP]}
  - {name: Dynamic, type: select, proxies: [Node], use: [Provider]}
  - {name: All, type: select, proxies: [Node], include-all: true}
sub-rules: {verge-app-1: ['MATCH,DIRECT']}
rules:
  - DOMAIN,blocked.example,REJECT
  - DOMAIN,ads.example,Ads
  - DOMAIN-SUFFIX,local,Local
  - IP-CIDR,192.168.0.0/16,DIRECT,no-resolve
  - GEOSITE,cn,DIRECT
  - GEOIP,CN,DIRECT,no-resolve
  - DOMAIN,remote.example,Node
  - RULE-SET,network,Remote,no-resolve
  - DOMAIN-SUFFIX,special,Alias
  - DOMAIN-SUFFIX,dynamic,Dynamic
  - NETWORK,UDP,All
  - MATCH,Remote
",
        )
        .map_err(|e| e.to_string())?;
        let original = config["rules"].as_sequence().ok_or("Missing rules")?.clone();
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        let rules = config["rules"].as_sequence().ok_or("Missing rendered rules")?;
        let mut expected = original;
        expected.insert(11, r"PROCESS-PATH,C:\OpenAI\Codex.exe,AI service".into());
        expected.insert(
            7,
            r"AND,((PROCESS-PATH,C:\OpenAI\Codex.exe),(RULE-SET,network,no-resolve)),AI service".into(),
        );
        expected.insert(
            6,
            r"AND,((PROCESS-PATH,C:\OpenAI\Codex.exe),(DOMAIN,remote.example)),AI service".into(),
        );
        expected.insert(
            0,
            r"NOT,((OR,((IN-TYPE,INNER),(PROCESS-PATH,C:\OpenAI\Codex.exe),(PROCESS-NAME,chrome.exe)))),DIRECT".into(),
        );
        assert_eq!(rules, &expected);
        assert_eq!(config["sub-rules"]["verge-app-1"][0], "MATCH,DIRECT");
        Ok(())
    }

    #[test]
    fn keeps_udp_fallbacks_and_existing_process_rules() -> Result<(), String> {
        let policy = extension().map_err(|e| e.to_string())?;
        let mut config: Mapping = serde_yaml_ng::from_str(
            r"
proxies:
  - {name: Tcp, type: http}
  - {name: Both, type: socks5, udp: true}
proxy-groups:
  - {name: 'AI service', type: select, proxies: [Both]}
  - {name: First, type: select, proxies: [Both, Tcp]}
  - {name: Second, type: select, proxies: [Both], disable-udp: true}
rules:
  - PROCESS-NAME,Codex.exe,Both
  - NETWORK,UDP,First
  - DOMAIN,host.example,Second
  - MATCH,First
  - MATCH,DIRECT
",
        )
        .map_err(|e| e.to_string())?;
        let mut expected = config["rules"].as_sequence().ok_or("Missing rules")?.clone();
        expected.insert(
            3,
            r"AND,((PROCESS-PATH,C:\OpenAI\Codex.exe),(NETWORK,TCP)),AI service".into(),
        );
        expected.insert(
            2,
            r"AND,((PROCESS-PATH,C:\OpenAI\Codex.exe),(NETWORK,TCP),(DOMAIN,host.example)),AI service".into(),
        );
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        let rules = config["rules"].as_sequence().ok_or("Missing rendered rules")?;
        assert_eq!(rules[1..], expected);
        Ok(())
    }

    #[test]
    fn paused_policy_preserves_rules_without_requiring_proxy_groups_or_lookup() -> Result<(), String> {
        let mut policy = extension().map_err(|e| e.to_string())?;
        let data = policy.app_routing.as_mut().ok_or("Missing policy")?;
        data["mode"] = Value::from("off");
        let mut config: Mapping =
            serde_yaml_ng::from_str("find-process-mode: 'off'\nrules: ['MATCH,Default']").map_err(|e| e.to_string())?;
        let original = config.clone();
        for source in [AppRoutingSource::Edit, AppRoutingSource::Saved] {
            policy.apply_app_routing(&mut config, "Work", source)?;
            assert_eq!(config, original);
        }
        Ok(())
    }

    #[test]
    fn keeps_internal_and_exempt_traffic_on_the_original_rules() -> Result<(), String> {
        let policy = extension().map_err(|e| e.to_string())?;
        let mut config: Mapping = serde_yaml_ng::from_str(
            "proxy-groups: [{name: 'AI service'}]\nrules: ['PROCESS-NAME,chrome.exe,REJECT','MATCH,Default']",
        )
        .map_err(|e| e.to_string())?;
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            config["rules"],
            Value::Sequence(vec![
                Value::from(
                    r"NOT,((OR,((IN-TYPE,INNER),(PROCESS-PATH,C:\OpenAI\Codex.exe),(PROCESS-NAME,chrome.exe)))),DIRECT"
                ),
                Value::from("PROCESS-NAME,chrome.exe,REJECT"),
                Value::from("MATCH,Default"),
            ])
        );
        Ok(())
    }

    #[test]
    fn rejects_missing_groups_and_stale_profiles_before_changing_rules() -> Result<(), String> {
        let mut policy = extension().map_err(|e| e.to_string())?;
        let mut config = Mapping::new();
        assert!(
            policy
                .apply_app_routing(&mut config, "Work", AppRoutingSource::Edit)
                .is_err()
        );
        let data = policy.app_routing.as_mut().ok_or("Missing policy")?;
        data["mode"] = Value::from("direct");
        assert!(
            policy
                .apply_app_routing(&mut config, "Home", AppRoutingSource::Saved)
                .is_err()
        );
        assert!(config.is_empty());
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Edit)?;
        assert_eq!(
            config["rules"],
            Value::Sequence(vec![
                Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,DIRECT"),
                Value::from("PROCESS-NAME,chrome.exe,DIRECT"),
            ])
        );
        Ok(())
    }

    #[test]
    fn missing_saved_group_rejects_only_its_process_until_the_group_returns() -> Result<(), String> {
        let mut policy = extension().map_err(|e| e.to_string())?;
        let data = policy.app_routing.as_mut().ok_or("Missing policy")?;
        data["apps"][1]["group"] = Value::from("Other");
        let mut config: Mapping = serde_yaml_ng::from_str(
            "proxies: [{name: Default, type: socks5, udp: true}]\nproxy-groups: [{name: Other}]\nrules: ['MATCH,Default']",
        )
        .map_err(|e| e.to_string())?;
        let mut repaired = config.clone();
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            config["rules"],
            Value::Sequence(vec![
                Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,REJECT"),
                Value::from("NOT,((OR,((IN-TYPE,INNER),(PROCESS-NAME,chrome.exe)))),DIRECT"),
                Value::from("PROCESS-NAME,chrome.exe,Other"),
                Value::from("MATCH,Default"),
            ])
        );
        let groups = repaired["proxy-groups"].as_sequence_mut().ok_or("Missing groups")?;
        let mut group = Mapping::new();
        group.insert("name".into(), "AI service".into());
        groups.push(group.into());
        policy.apply_app_routing(&mut repaired, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            repaired["rules"][1],
            Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,AI service")
        );
        Ok(())
    }

    #[test]
    fn process_names_cannot_shadow_inherited_paths() -> Result<(), String> {
        let policy: SeqMap = serde_yaml_ng::from_str(
            r"
app-routing:
  profile: Work
  mode: only
  apps:
    - {type: PROCESS-PATH, value: 'C:\Apps\Chrome.exe', group: null}
    - {type: PROCESS-NAME, value: chrome.exe, group: Test}
",
        )
        .map_err(|e| e.to_string())?;
        assert!(policy.prepend.is_empty() && policy.append.is_empty() && policy.delete.is_empty());
        assert!(serde_yaml_ng::from_str::<SeqMap>("prepend: invalid").is_err());
        let mut config = Mapping::new();
        assert!(
            policy
                .apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)
                .is_err()
        );
        assert!(config.is_empty());
        Ok(())
    }

    #[test]
    fn disabled_process_lookup_suspends_saved_policies_without_a_direct_fallback() -> Result<(), String> {
        let policy = extension().map_err(|e| e.to_string())?;
        let mut config = Mapping::new();
        config.insert("find-process-mode".into(), "OFF".into());
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert!(!config.contains_key("rules"));
        assert!(
            policy
                .apply_app_routing(&mut config, "Work", AppRoutingSource::Edit)
                .is_err()
        );
        Ok(())
    }

    #[test]
    fn preserves_literal_parentheses_in_process_paths() {
        assert_eq!(
            process_condition("PROCESS-PATH", r"C:\Tools (x86)\a+[1].exe"),
            r"PROCESS-PATH-REGEX,(?i)^C:\\Tools \x28x86\x29\\a\+\[1\]\.exe$"
        );
    }

    #[test]
    fn coalesces_processes_bound_to_the_same_group() -> Result<(), String> {
        let mut policy = extension().map_err(|e| e.to_string())?;
        let data = policy.app_routing.as_mut().ok_or("Missing policy")?;
        data["apps"][1]["group"] = "AI service".into();
        #[cfg(windows)]
        {
            data["apps"][0]["value"] = "C:/OpenAI/Codex.exe".into();
        }
        let mut config: Mapping = serde_yaml_ng::from_str(
            "proxies: [{name: P, type: vmess, udp: true}]\nproxy-groups: [{name: 'AI service'}]\nrules: ['IP-CIDR,10.0.0.0/8,P,no-resolve','MATCH,P']",
        ).map_err(|e| e.to_string())?;
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            config["rules"][1],
            r"AND,((OR,((PROCESS-PATH,C:\OpenAI\Codex.exe),(PROCESS-NAME,chrome.exe))),(IP-CIDR,10.0.0.0/8,no-resolve)),AI service"
        );
        assert_eq!(
            config["rules"][3],
            r"OR,((PROCESS-PATH,C:\OpenAI\Codex.exe),(PROCESS-NAME,chrome.exe)),AI service"
        );
        Ok(())
    }
}
