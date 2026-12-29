use crate::SeqMap;
use serde::Deserialize;
use serde_yaml_ng::{Mapping, Value};
use std::collections::HashSet;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum AppRoutingSource {
    Saved,
    Edit,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Mode {
    Only,
    Direct,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Policy {
    profile: String,
    mode: Mode,
    apps: Vec<Application>,
}

#[derive(Deserialize)]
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

impl SeqMap {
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
        if config.get("find-process-mode").and_then(Value::as_str) == Some("off") {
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
        let mut exceptions = vec!["(IN-TYPE,INNER)".to_owned()];
        for app in policy.apps {
            let value = app.value;
            let kind = app.kind;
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
            let target = match (&policy.mode, app.group) {
                (Mode::Direct, _) => "DIRECT".to_owned(),
                (Mode::Only, Some(name)) => {
                    let available = valid_field(&name)
                        && !matches!(name.as_str(), "DIRECT" | "GLOBAL" | "REJECT" | "REJECT-DROP" | "PASS")
                        && groups
                            .into_iter()
                            .flatten()
                            .filter(|group| group.get("name").and_then(Value::as_str) == Some(name.as_str()))
                            .count()
                            == 1;
                    if available {
                        name
                    } else if source == AppRoutingSource::Saved {
                        "REJECT".to_owned()
                    } else {
                        return Err(format!("App routing group unavailable: {name}"));
                    }
                }
                (Mode::Only, None) => {
                    if value.contains(['(', ')']) {
                        return Err("Parentheses are not supported in app routing exceptions".into());
                    }
                    exceptions.push(format!("({kind},{value})"));
                    continue;
                }
            };
            managed.push(Value::from(format!("{kind},{value},{target}")));
        }
        if matches!(policy.mode, Mode::Only) {
            let scope = if exceptions.len() == 1 {
                exceptions.join("")
            } else {
                format!("(OR,({}))", exceptions.join(","))
            };
            managed.push(Value::from(format!("NOT,({scope}),DIRECT")));
        }
        let rules = config
            .entry("rules".into())
            .or_insert_with(|| Value::Sequence(Vec::new()));
        let rules = rules.as_sequence_mut().ok_or("Expected a list of rules")?;
        rules.splice(..0, managed);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
                Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,AI service"),
                Value::from("NOT,((OR,((IN-TYPE,INNER),(PROCESS-NAME,chrome.exe)))),DIRECT"),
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
        let mut config: Mapping = serde_yaml_ng::from_str("proxy-groups: [{name: Other}]\nrules: ['MATCH,Default']")
            .map_err(|e| e.to_string())?;
        let mut repaired = config.clone();
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            config["rules"],
            Value::Sequence(vec![
                Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,REJECT"),
                Value::from("PROCESS-NAME,chrome.exe,Other"),
                Value::from("NOT,((IN-TYPE,INNER)),DIRECT"),
                Value::from("MATCH,Default"),
            ])
        );
        let groups = repaired["proxy-groups"].as_sequence_mut().ok_or("Missing groups")?;
        let mut group = Mapping::new();
        group.insert("name".into(), "AI service".into());
        groups.push(group.into());
        policy.apply_app_routing(&mut repaired, "Work", AppRoutingSource::Saved)?;
        assert_eq!(
            repaired["rules"][0],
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
        config.insert("find-process-mode".into(), "off".into());
        policy.apply_app_routing(&mut config, "Work", AppRoutingSource::Saved)?;
        assert!(!config.contains_key("rules"));
        assert!(
            policy
                .apply_app_routing(&mut config, "Work", AppRoutingSource::Edit)
                .is_err()
        );
        Ok(())
    }
}
