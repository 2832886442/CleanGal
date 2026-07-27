use serde::{Deserialize, Serialize};

/// 游戏条目
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Game {
    pub id: String,
    pub name: String,
    pub alias: Option<String>,
    pub path: String,
    /// 封面文件名（存储在 CoverArt/ 目录下），空字符串表示无封面
    #[serde(default)]
    pub cover: String,
    pub category: String,
    pub tags: Vec<String>,
    /// 状态: 未游玩 | 游玩中 | 已通关 | 搁置
    pub status: String,
    /// 简介
    #[serde(default)]
    pub description: String,
    /// 游玩时长（分钟）
    pub play_time: u64,
    /// ISO 日期字符串
    pub last_play: Option<String>,
    pub favorite: bool,
    /// 截图文件名列表
    #[serde(default)]
    pub screenshots: Vec<String>,
}

fn default_color() -> String {
    "#9ca3af".to_string()
}

/// 排名等级
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct RankLevel {
    pub level: i32,
    pub name: String,
    pub game_ids: Vec<String>,
    #[serde(default = "default_color")]
    pub color: String,
}

/// 排名
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Ranking {
    pub id: String,
    pub name: String,
    pub levels: Vec<RankLevel>,
    pub created_at: String,
    pub updated_at: String,
    /// 排名内临时添加的虚拟游戏（不进入全局游戏库，无启动/截图等功能，仅用于排名）
    #[serde(default)]
    pub virtual_games: Vec<Game>,
}

/// Bangumi 查询返回的填充数据（前端用于覆盖表单字段）
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BangumiFillData {
    pub name: String,
    pub name_cn: String,
    pub summary: String,
    pub cover: String, // Base64 data URI（前端填充用，添加游戏时才转为文件）
    pub tags: Vec<String>,
    pub date: String,
}

/// 八维评分
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Rating {
    pub id: String,
    pub game_id: String,
    pub game_name: String,
    /// 画面
    pub art: u8,
    /// 剧情
    pub story: u8,
    /// 音乐
    pub music: u8,
    /// 角色
    pub character: u8,
    /// 分支
    pub route: u8,
    /// 系统
    pub system: u8,
    /// 配音
    pub voice: u8,
    /// 重玩价值
    pub replay_value: u8,
    /// 总体评分 (0-10)
    pub overall: f32,
    /// 推荐程度: strong_no | no | neutral | yes | strong_yes
    pub recommend: String,
    /// 游玩状态: not_started | in_progress | finished_one | finished_main | finished_all | dropped
    pub play_status: String,
    /// 剧透程度: none | portion | serious
    pub spoiler_level: String,
    /// 简评
    #[serde(default)]
    pub short_summary: String,
    /// 详细评价
    #[serde(default)]
    pub full_review: String,
    /// 封面（Bangumi 临时游戏保存 base64，本地游戏留空从文件读取）
    #[serde(default)]
    pub cover: String,
    pub created_at: String,
    pub updated_at: String,
}

/// 应用主数据
#[derive(Debug, Serialize, Deserialize, Default, Clone)]
pub struct AppData {
    pub games: Vec<Game>,
    #[serde(default)]
    pub rankings: Vec<Ranking>,
    #[serde(default)]
    pub custom_categories: Vec<String>,
    #[serde(default)]
    pub ratings: Vec<Rating>,
}

/// 应用设置
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub theme: String,
    #[serde(alias = "window_radius")]
    pub window_radius: u32,
    pub startup: bool,
    #[serde(alias = "close_action")]
    pub close_action: String,
    #[serde(alias = "default_view")]
    pub default_view: String,
    /// 自定义数据存储路径（空字符串 = 使用默认 install_dir/Data）
    #[serde(default, alias = "data_root")]
    pub data_root: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            window_radius: 14,
            startup: false,
            close_action: "tray".into(),
            default_view: "grid".into(),
            data_root: String::new(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json;

    #[test]
    fn test_settings_serialize_camel_case() {
        let settings = Settings {
            theme: "dark".into(),
            window_radius: 10,
            startup: true,
            close_action: "exit".into(),
            default_view: "list".into(),
            data_root: "/custom/path".into(),
        };

        let json = serde_json::to_string(&settings).unwrap();
        println!("序列化结果: {}", json);

        assert!(json.contains("\"closeAction\""));
        assert!(json.contains("\"defaultView\""));
        assert!(json.contains("\"windowRadius\""));
        assert!(!json.contains("\"close_action\""));
    }

    #[test]
    fn test_settings_deserialize_camel_case() {
        let json = r#"{
            "theme": "dark",
            "windowRadius": 10,
            "startup": true,
            "closeAction": "exit",
            "defaultView": "list",
            "dataRoot": "/custom/path"
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.theme, "dark");
        assert_eq!(settings.window_radius, 10);
        assert_eq!(settings.startup, true);
        assert_eq!(settings.close_action, "exit");
        assert_eq!(settings.default_view, "list");
        assert_eq!(settings.data_root, "/custom/path");
    }

    #[test]
    fn test_settings_deserialize_snake_case() {
        let json = r#"{
            "theme": "dark",
            "window_radius": 10,
            "startup": true,
            "close_action": "exit",
            "default_view": "list",
            "data_root": "/custom/path"
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.theme, "dark");
        assert_eq!(settings.window_radius, 10);
        assert_eq!(settings.startup, true);
        assert_eq!(settings.close_action, "exit");
        assert_eq!(settings.default_view, "list");
        assert_eq!(settings.data_root, "/custom/path");
    }

    #[test]
    fn test_settings_deserialize_mixed_case() {
        let json = r#"{
            "theme": "dark",
            "window_radius": 10,
            "startup": true,
            "closeAction": "exit",
            "default_view": "grid"
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.close_action, "exit");
        assert_eq!(settings.default_view, "grid");
    }

    #[test]
    fn test_settings_partial_fields() {
        let json = r#"{
            "closeAction": "exit"
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        assert_eq!(settings.close_action, "exit");
        assert_eq!(settings.theme, "system");
        assert_eq!(settings.default_view, "grid");
        assert_eq!(settings.startup, false);
    }
}
