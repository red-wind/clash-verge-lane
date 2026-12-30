use super::IProfiles;
use crate::{enhance::invalidate_chain_item, utils::help};
use anyhow::{Result, ensure};
use clash_verge_config_render::SeqMap;
use std::path::{Path, PathBuf};
use tokio::fs;

fn rules_file<'a>(profiles: &'a IProfiles, uid: &str) -> Option<&'a str> {
    let owner = profiles.get_item(uid).ok()?;
    if !matches!(owner.itype.as_deref(), Some("local" | "remote")) {
        return None;
    }
    let rules = owner.current_rules()?;
    let item = profiles.get_item(rules).ok()?;
    let file = item.file.as_deref()?;
    if item.itype.as_deref() != Some("rules") || Path::new(file).file_name()?.to_str()? != file {
        return None;
    }
    let items = profiles.items.as_ref()?;
    let shared = items.iter().any(|other| {
        (other.uid != owner.uid && other.current_rules() == Some(rules))
            || (other.uid != item.uid
                && other
                    .file
                    .as_deref()
                    .is_some_and(|name| name.eq_ignore_ascii_case(file)))
    });
    (!shared).then_some(file)
}

pub(crate) struct RoutingSeed {
    path: PathBuf,
    original: String,
    staged: String,
}

impl RoutingSeed {
    pub(crate) async fn stage(profiles: &IProfiles, target: &str, dir: &Path) -> Result<Option<Self>> {
        let Some(current) = profiles.current.as_deref().filter(|&uid| uid != target) else {
            return Ok(None);
        };
        let (Some(from), Some(to)) = (rules_file(profiles, current), rules_file(profiles, target)) else {
            return Ok(None);
        };
        let Ok(source) = fs::read_to_string(dir.join(from)).await else {
            return Ok(None);
        };
        let Ok(rules) = serde_yaml_ng::from_str::<SeqMap>(&source) else {
            return Ok(None);
        };
        if rules.app_routing.is_none() {
            return Ok(None);
        }
        let path = dir.join(to);
        let original = match fs::read_to_string(&path).await {
            Ok(contents) => contents,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(error.into()),
        };
        let Some(staged) = rules
            .seed_app_routing(current, target, &original)
            .map_err(anyhow::Error::msg)?
        else {
            return Ok(None);
        };
        let seed = Self { path, original, staged };
        seed.replace(&seed.original, &seed.staged).await?;
        Ok(Some(seed))
    }

    async fn replace(&self, expected: &str, contents: &str) -> Result<()> {
        ensure!(
            fs::read_to_string(&self.path).await? == expected,
            "The rule extension changed during profile selection"
        );
        help::save_yaml_str(&self.path, contents, None).await?;
        invalidate_chain_item(&self.path);
        Ok(())
    }

    pub(crate) async fn rollback(self) -> Result<()> {
        self.replace(&self.staged, &self.original).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn first_switch_seeds_only_unconfigured_rules_and_can_be_rolled_back() -> Result<()> {
        let mut profiles: IProfiles = serde_yaml_ng::from_str(
            "current: A
items:
  - {uid: A, type: local, option: {rules: ra}}
  - {uid: B, type: remote, option: {rules: rb}}
  - {uid: ra, type: rules, file: a.yaml}
  - {uid: rb, type: rules, file: b.yaml}",
        )?;
        let root = std::env::temp_dir().join(format!("routing-{}", nanoid::nanoid!()));
        fs::create_dir(&root).await?;
        let a = root.join("a.yaml");
        let b = root.join("b.yaml");
        let original = "# Keep me\r\nprepend: ['DOMAIN,printer.lan,DIRECT']\r\n";
        let saved =
            "app-routing: {profile: A, mode: only, apps: [{type: PROCESS-NAME, value: example.exe, group: Special}]}";
        fs::write(&a, saved).await?;
        fs::write(&b, original).await?;
        let seed = RoutingSeed::stage(&profiles, "B", &root)
            .await?
            .ok_or_else(|| anyhow::anyhow!("missing seed"))?;
        let transferred = fs::read_to_string(&b).await?;
        assert!(transferred.contains("example.exe") && !transferred.contains("Special"));
        assert!(transferred.starts_with(original));
        seed.rollback().await?;
        assert_eq!(fs::read_to_string(&b).await?, original);

        assert!(RoutingSeed::stage(&profiles, "B", &root).await?.is_some());
        profiles.current = Some("B".into());
        assert!(RoutingSeed::stage(&profiles, "A", &root).await?.is_none());
        assert_eq!(fs::read_to_string(&a).await?, saved);
        profiles.current = Some("A".into());
        assert!(RoutingSeed::stage(&profiles, "B", &root).await?.is_none());
        assert_eq!(fs::read_to_string(&b).await?, transferred);
        fs::remove_dir_all(root).await?;
        Ok(())
    }
}
