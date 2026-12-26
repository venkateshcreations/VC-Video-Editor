mod export;
mod media;
mod paths;
mod project;
mod system;

use serde_json::Value;
use tauri::AppHandle;

#[tauri::command(async)]
fn probe_media(path: String) -> Result<media::MediaInfo, String> {
    media::probe(&path)
}

#[tauri::command(async)]
fn generate_thumbnail(path: String, time: Option<f64>) -> Result<String, String> {
    media::generate_thumbnail(&path, time.unwrap_or(0.0))
}

#[tauri::command(async)]
fn generate_waveform(path: String, buckets: Option<u32>) -> Result<Vec<f32>, String> {
    media::generate_waveform(&path, buckets)
}

#[tauri::command(async)]
fn generate_proxy(path: String) -> Result<String, String> {
    media::generate_proxy(&path)
}

#[tauri::command(async)]
fn save_generated_png(data: String, category: String) -> Result<String, String> {
    media::save_generated_png(&data, &category, "")
}

#[tauri::command(async)]
fn extract_frame(path: String, time: f64) -> Result<String, String> {
    media::extract_frame(&path, time)
}

#[tauri::command(async)]
fn generated_dir() -> String {
    paths::generated_dir().to_string_lossy().to_string()
}

#[tauri::command(async)]
fn extract_audio(
    path: String,
    in_point: f64,
    duration: f64,
    out_path: String,
) -> Result<String, String> {
    media::extract_audio(&path, in_point, duration, &out_path)
}

#[tauri::command(async)]
fn reverse_clip(path: String, in_point: f64, duration: f64) -> Result<String, String> {
    media::reverse_clip(&path, in_point, duration)
}

#[tauri::command(async)]
fn enhance_audio(path: String) -> Result<String, String> {
    media::enhance_audio(&path)
}

#[tauri::command(async)]
fn normalize_audio(path: String) -> Result<String, String> {
    media::normalize_audio(&path)
}

#[tauri::command(async)]
fn save_recorded_media(name: String, bytes: Vec<u8>) -> Result<String, String> {
    media::save_recorded_media(&name, &bytes)
}

#[tauri::command(async)]
fn run_export(app: AppHandle, req: export::ExportRequest) -> Result<export::ExportOutcome, String> {
    export::run_export(Some(app), req)
}

#[tauri::command]
fn cancel_export(job_id: String) -> bool {
    export::cancel_export(&job_id)
}

#[tauri::command(async)]
fn detect_hardware() -> Vec<String> {
    export::detect_hardware()
}

#[tauri::command(async)]
fn save_project(path: String, project: Value) -> Result<Value, String> {
    project::save_project(path, project)
}

#[tauri::command(async)]
fn load_project(path: String) -> Result<Value, String> {
    project::load_project(path)
}

#[tauri::command(async)]
fn verify_media_paths(paths: Vec<String>) -> Vec<bool> {
    project::verify_media_paths(paths)
}

#[tauri::command(async)]
fn get_settings() -> Value {
    project::get_settings()
}

#[tauri::command(async)]
fn save_settings(settings: Value) -> Result<(), String> {
    project::save_settings(settings)
}

#[tauri::command(async)]
fn get_recent() -> Vec<Value> {
    project::get_recent()
}

#[tauri::command(async)]
fn set_recent(items: Vec<Value>) -> Result<(), String> {
    project::set_recent(items)
}

#[tauri::command(async)]
fn autosave_project(project: Value) -> Result<Value, String> {
    project::autosave_project(project)
}

#[tauri::command(async)]
fn list_autosaves() -> Vec<Value> {
    project::list_autosaves()
}

#[tauri::command(async)]
fn read_autosave(id: String) -> Result<Value, String> {
    project::read_autosave(id)
}

#[tauri::command(async)]
fn delete_autosave(id: String) -> Result<(), String> {
    project::delete_autosave(id)
}

#[tauri::command(async)]
fn app_info() -> Value {
    system::app_info()
}

#[tauri::command(async)]
fn cache_usage() -> Value {
    system::cache_usage()
}

#[tauri::command(async)]
fn clear_cache() -> Result<Value, String> {
    system::clear_cache()
}

#[tauri::command(async)]
fn reveal_path(path: String) -> Result<(), String> {
    system::reveal_path(path)
}

#[tauri::command(async)]
fn open_path(path: String) -> Result<(), String> {
    system::open_path(path)
}

#[tauri::command(async)]
fn path_exists(path: String) -> bool {
    system::path_exists(path)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            probe_media,
            generate_thumbnail,
            generate_waveform,
            generate_proxy,
            save_generated_png,
            extract_frame,
            generated_dir,
            extract_audio,
            reverse_clip,
            enhance_audio,
            normalize_audio,
            save_recorded_media,
            run_export,
            cancel_export,
            detect_hardware,
            save_project,
            load_project,
            verify_media_paths,
            get_settings,
            save_settings,
            get_recent,
            set_recent,
            autosave_project,
            list_autosaves,
            read_autosave,
            delete_autosave,
            app_info,
            cache_usage,
            clear_cache,
            reveal_path,
            open_path,
            path_exists
        ])
        .run(tauri::generate_context!())
        .expect("error while running VC-Video Editor");
}
