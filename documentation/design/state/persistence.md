# Persistence

## 11. Persistence

### 11.1 Storage

- Local browser storage (autosave)
- Manual save/load

### 11.2 Export/Import

- JSON-based format
- Full workspace export
- Encounter-only export
- Every exported file includes a `schemaVersion` field from MVP onward, so
- future format changes can be detected and migrated rather than silently breaking older save files.

- Workspace export/import lives in Settings. Encounter import lives in Library → Encounters → Add. Each entry point accepts only its own envelope kind; a valid wrong-kind file directs the user to the correct entry point and makes no changes. Imports validate the complete file before offering actions. Workspace Merge retains the active encounter, remaps workspace-level IDs and references, and commits atomically. Workspace Overwrite creates a recoverable local backup before atomic replacement. Encounter import asks for a destination folder, assigns a collision-safe ID, saves the Encounter, and loads it.

### 11.3 Encounter lifecycle and local Library

- A new Encounter begins as an autosaved recovery draft. Its first Save prompts for a non-empty name and a Library destination folder before creating its saved record. An unfiled draft must be Saved, Discarded, or kept by choosing Cancel before loading or creating another Encounter. Refresh restores the latest saved Encounter or recovery draft before showing the editable workspace. Loading a snapshot starts fresh history and clears transient state.

- An icon-only Save button beside the Encounter name both starts saving and shows Saving, Saved, or Failed state. Ctrl/Cmd+S invokes that same action. A failed save preserves the in-memory Encounter and offers JSON export containing its current EncounterState and required assets; session history is not included. The Encounter Library supports creating folders and loading, renaming, duplicating, moving, and deleting saved Encounters. Deleting the active Encounter opens a blocking prompt to Load another or Create new before editing continues; the prompt cannot be dismissed without choosing one of those actions.

- Only one browser tab edits the local workspace at a time. Additional tabs show a persistent lock warning, “Read-only—open in another tab,” and may inspect, navigate, and export, but may not edit Encounters or Library records, import files, or reset data. When the writer releases its lock, a waiting tab reloads the latest workspace before becoming editable.

- Deleting any saved asset moves it to the Deleted section of its asset browser; single-item deletion requires confirmation. A folder deletion requires confirmation that lists the contained items to be deleted. Deleting a folder recursively deletes its child folders and soft-deletes every contained item to the relevant asset browser's Deleted section, then removes the folder tree. Each asset browser has its own Deleted section at the bottom left, outside the folder hierarchy. The folder-delete confirmation lists affected Encounters and may arrange a long list in multiple columns. Deleted items can be restored for seven days, then are permanently purged. Users may permanently delete one item early or Delete all items in that browser's Deleted section, each with confirmation. Restore returns an item to its original folder path. If that path no longer exists, the user chooses a destination in a file-browser dialog for the appropriate asset type.

### 11.4 Local reset

- Settings → Data provides Reset local data with an optional workspace export. Reset requires the writer tab and exact phrase `RESET LOCAL DATA`. It removes only application-owned records and namespaced preferences, restores defaults, disconnects local cloud state without deleting remote data, and creates a new Untitled Encounter recovery draft. An in-progress marker and recovery sequence make interrupted resets safe.

### 11.5 Future cloud

- Cloud sync is optional monetization and preserves IndexedDB as the local source of truth. Signing in with Google starts synchronization after an entitlement check. The active encounter remains device-local; saved encounters, the Library, the recovery draft, and the five most recently accessed saved encounters synchronize through Firebase.

- When local and cloud workspaces both exist, the user chooses Merge, Use cloud, or Keep this device. Merge is the primary option. Replacement always creates a recoverable backup first, and replacing cloud data requires the exact phrase `REPLACE CLOUD DATA`. Concurrent valid edits are preserved as clearly named conflict-copy encounters rather than silently overwritten.

- Uploaded images use private Firebase object storage with per-upload limits of 25 MB for Backgrounds and 10 MB for Tokens, and a 200 MB total allowance per user. An uploaded asset of 10 MB or less can be used as either a Background or a Token and counts once; a larger Background cannot be used as a Token. Google Drive, HTTP(S), and Spotify links remain external and do not consume Cloud Storage quota. Google Drive images remain live links owned by the user, become accessible after incremental Google authorization, and are not copied into application storage unless the user explicitly chooses to upload a copy.

- When an asset loses its last reference, retain it for seven days and continue counting it toward quota. A new reference cancels pending deletion. If a new upload needs quota space, unreferenced retained assets may be reclaimed early. Local reset signs out and removes local synchronization state without deleting cloud data.

