use clash_verge_config_render::{AppRoutingSource, SeqMap};
use serde_yaml_ng::Mapping;
use std::io;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let app = if cfg!(windows) { "curl.exe" } else { "curl" };
    let previous: SeqMap = serde_yaml_ng::from_str(&format!(
        "app-routing:
  profile: previous
  mode: only
  apps:
    - {{type: PROCESS-NAME, value: {app}, group: OldGroup}}"
    ))?;
    let saved = previous
        .seed_app_routing("previous", "current", "prepend: []")?
        .ok_or("missing app routing after profile switch")?;
    let current: SeqMap = serde_yaml_ng::from_str(&saved)?;
    let mut config: Mapping = serde_yaml_ng::from_reader(io::stdin().lock())?;
    current.apply_app_routing(&mut config, "current", AppRoutingSource::Saved)?;
    serde_json::to_writer(io::stdout().lock(), &config)?;
    Ok(())
}
