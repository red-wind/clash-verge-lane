use super::CmdResult;
use crate::{
    cmd::StringifyErr as _,
    cmd::validate::{ValidationNoticeTarget, handle_validation_notice},
    config::{Config, profiles::PROFILE_WRITE_LOCK, read_profile_item_file},
    core::auto_backup::{self, AutoBackupTrigger},
    core::{
        CoreManager, handle,
        validate::{CoreConfigValidator, ValidationOutcome},
    },
    utils::dirs,
};
use clash_verge_logging::{Type, logging};
use tokio::fs;
use tristr::alias::String;

fn app_routing(source: &str) -> Option<serde_yaml_ng::Value> {
    serde_yaml_ng::from_str::<serde_yaml_ng::Mapping>(source)
        .ok()?
        .remove("app-routing")
}

#[derive(serde::Deserialize, specta::Type)]
pub struct RuleWriteGuard {
    profile: std::string::String,
    source: std::string::String,
}

#[tauri::command]
#[specta::specta]
pub async fn save_profile_file(
    index: std::string::String,
    file_data: Option<std::string::String>,
    expected: Option<RuleWriteGuard>,
) -> CmdResult<ValidationOutcome> {
    let index: String = index.into();
    let file_data = file_data.map(String::from);
    let file_data = match file_data {
        Some(d) => d,
        None => return Ok(ValidationOutcome::Valid),
    };

    let backup_trigger = match index.as_str() {
        "Merge" => Some(AutoBackupTrigger::GlobalMerge),
        "Script" => Some(AutoBackupTrigger::GlobalScript),
        _ => None,
    };

    let profiles = Config::profiles().await;
    let is_rules_file = profiles.latest_arc().get_item(&index).stringify_err()?.itype.as_deref() == Some("rules");
    let _write = if is_rules_file || expected.is_some() {
        Some(PROFILE_WRITE_LOCK.lock().await)
    } else {
        None
    };
    let (rel_path, is_merge_file, is_script_file, affects_runtime) = {
        let profiles_guard = profiles.latest_arc();
        let item = profiles_guard.get_item(&index).stringify_err()?;
        if let Some(guard) = &expected {
            let owner = profiles_guard.get_item(&guard.profile).stringify_err()?;
            if owner.current_rules() != Some(&index)
                || (profiles_guard.affects_runtime(&index)
                    && profiles_guard.current.as_deref() != Some(guard.profile.as_str()))
                || item.itype.as_deref() != Some("rules")
            {
                return Err("The active rule extension changed".into());
            }
        }
        let is_merge = item.itype.as_ref().is_some_and(|t| t == "merge");
        let path = item.file.clone().ok_or("file field is null")?;
        let is_script = item.itype.as_ref().is_some_and(|t| t == "script") || path.ends_with(".js");
        let affects_runtime = profiles_guard.affects_runtime(&index);
        (path, is_merge, is_script, affects_runtime)
    };

    let profiles_dir = dirs::app_profiles_dir().stringify_err()?;
    let file_path = profiles_dir.join(rel_path.as_str());
    let file_path_str = file_path.to_string_lossy().to_string();

    let original_existed = fs::try_exists(&file_path).await.map_err(|err| {
        String::from(format!(
            "failed to check profile file \"{}\": {err}",
            file_path.display()
        ))
    })?;
    let original_content = if original_existed {
        read_profile_item_file(Some(rel_path.as_str())).await.stringify_err()?
    } else {
        String::new()
    };

    if expected.is_some_and(|guard| guard.source != original_content.as_str()) {
        return Err("The rule extension was edited. Reopen the preview before saving.".into());
    }
    let editing_routing = is_rules_file && app_routing(&file_data) != app_routing(&original_content);
    if editing_routing {
        if !affects_runtime {
            return Err("The active rule extension changed".into());
        }
        serde_yaml_ng::from_str::<clash_verge_config_render::SeqMap>(&file_data).stringify_err()?;
    }
    fs::write(&file_path, &file_data).await.stringify_err()?;
    crate::enhance::invalidate_chain_item(&file_path);

    let apply = handle_saved_profile_file(
        &file_path_str,
        &file_path,
        &original_content,
        original_existed,
        is_merge_file,
        is_script_file,
        affects_runtime,
    );
    let changes_applied = if editing_routing {
        crate::enhance::APP_ROUTING_SOURCE
            .scope(clash_verge_config_render::AppRoutingSource::Edit, apply)
            .await?
    } else {
        apply.await?
    };

    if changes_applied.is_valid()
        && let Some(trigger) = backup_trigger
    {
        auto_backup::trigger_backup(trigger);
    }

    Ok(changes_applied)
}

async fn restore_original(
    file_path: &std::path::Path,
    original_content: &str,
    original_existed: bool,
) -> CmdResult<()> {
    if original_existed {
        fs::write(file_path, original_content).await.stringify_err()?;
    } else {
        fs::remove_file(file_path).await.stringify_err()?;
    }
    crate::enhance::invalidate_chain_item(file_path);
    Ok(())
}

async fn handle_saved_profile_file(
    file_path_str: &str,
    file_path: &std::path::Path,
    original_content: &str,
    original_existed: bool,
    is_merge_file: bool,
    is_script_file: bool,
    affects_runtime: bool,
) -> CmdResult<ValidationOutcome> {
    let (target, file_type) = if is_script_file {
        (ValidationNoticeTarget::Script, "脚本文件")
    } else if is_merge_file {
        (ValidationNoticeTarget::Merge, "合并配置文件")
    } else {
        (ValidationNoticeTarget::Runtime, "YAML配置文件")
    };

    match CoreConfigValidator::validate_config_file_outcome(file_path_str, Some(is_merge_file)).await {
        Ok(outcome) if outcome.is_valid() => {}
        Ok(outcome) => {
            logging!(warn, Type::Config, "[cmd配置save] 文件验证失败: {}", outcome);
            restore_original(file_path, original_content, original_existed).await?;
            handle_validation_notice(&outcome, target, file_type);
            return Ok(outcome);
        }
        Err(e) => {
            logging!(error, Type::Config, "[cmd配置save] 验证过程发生错误: {e:#}");
            restore_original(file_path, original_content, original_existed).await?;
            return Err(e.to_string().into());
        }
    }

    if !affects_runtime {
        return Ok(ValidationOutcome::Valid);
    }

    logging!(
        info,
        Type::Config,
        "[cmd配置save] 保存项影响当前运行时配置，开始统一应用"
    );
    match CoreManager::global().update_config_forced().await {
        Ok(outcome) if outcome.is_valid() => {
            handle::Handle::refresh_clash();
            Ok(ValidationOutcome::Valid)
        }
        Ok(outcome) => {
            logging!(warn, Type::Config, "[cmd配置save] 运行时配置应用失败: {}", outcome);
            restore_original(file_path, original_content, original_existed).await?;
            handle_validation_notice(&outcome, ValidationNoticeTarget::Runtime, "运行时配置");
            Ok(outcome)
        }
        Err(err) => {
            logging!(error, Type::Config, "[cmd配置save] 运行时配置应用错误: {err:#}");
            restore_original(file_path, original_content, original_existed).await?;
            Err(err.to_string().into())
        }
    }
}
