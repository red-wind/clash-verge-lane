use crate::SeqMap;
use serde::Deserialize;
use serde_yaml_ng::{Mapping, Value};
use std::collections::HashSet;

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
    pub fn apply_app_routing(&self, config: &mut Mapping, uid: &str) -> Result<(), String> {
        let Some(data) = &self.app_routing else {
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
            return Err("App routing requires process lookup".into());
        }
        let groups = config.get("proxy-groups").and_then(Value::as_sequence);
        let mut seen = HashSet::new();
        let mut managed = Vec::new();
        let mut exceptions = vec!["(IN-TYPE,INNER)".to_owned()];
        for app in policy.apps {
            let value = app.value;
            let kind = app.kind;
            let path = value.contains(['/', '\\']);
            if !valid_field(&value)
                || !matches!((kind.as_str(), path), ("PROCESS-PATH", true) | ("PROCESS-NAME", false))
                || !seen.insert(value.to_lowercase())
            {
                return Err("Invalid or duplicate process in app routing".into());
            }
            let target = match (&policy.mode, app.group) {
                (Mode::Direct, _) => "DIRECT".to_owned(),
                (Mode::Only, Some(name)) => {
                    if !valid_field(&name)
                        || matches!(name.as_str(), "DIRECT" | "GLOBAL" | "REJECT" | "REJECT-DROP" | "PASS")
                        || groups
                            .into_iter()
                            .flatten()
                            .filter(|group| group.get("name").and_then(Value::as_str) == Some(name.as_str()))
                            .count()
                            != 1
                    {
                        return Err(format!("App routing group unavailable: {name}"));
                    }
                    name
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
    fn keeps_internal_and_exempt_traffic_on_the_original_rules() -> Result<(), String> {
        let policy = extension().map_err(|e| e.to_string())?;
        let mut config: Mapping = serde_yaml_ng::from_str(
            "proxy-groups: [{name: 'AI service'}]\nrules: ['PROCESS-NAME,chrome.exe,REJECT','MATCH,Default']",
        )
        .map_err(|e| e.to_string())?;
        policy.apply_app_routing(&mut config, "Work")?;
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
        assert!(policy.apply_app_routing(&mut config, "Work").is_err());
        let data = policy.app_routing.as_mut().ok_or("Missing policy")?;
        data["mode"] = Value::from("direct");
        assert!(policy.apply_app_routing(&mut config, "Home").is_err());
        assert!(config.is_empty());
        policy.apply_app_routing(&mut config, "Work")?;
        assert_eq!(
            config["rules"],
            Value::Sequence(vec![
                Value::from(r"PROCESS-PATH,C:\OpenAI\Codex.exe,DIRECT"),
                Value::from("PROCESS-NAME,chrome.exe,DIRECT"),
            ])
        );
        Ok(())
    }
}
