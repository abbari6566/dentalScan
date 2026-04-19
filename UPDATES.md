# Updates

## Phase 1: Scan Enhancement
- Added a responsive mouth guide overlay to the camera view.
- Added per-angle instructions for Front, Left, Right, Upper, and Lower scans.
- Added a simulated quality indicator that changes from aligning, to steady, to ready.
- Kept the camera flow lightweight by avoiding real-time computer vision or frame analysis.
- Added a color-highlighted mouth zone while keeping the rest of the camera feed muted.

## Phase 2: Notification System
- Triggered a simulated clinic notification when all 5 scan images are completed.
- Implemented `POST /api/notify` to create a persisted `Notification` record.
- Added unread/read tracking through the existing Prisma `Notification` model.
- Added `GET /api/notify` to fetch notifications.
- Added `PATCH /api/notify` to update the read state.

## Phase 3: Patient-Dentist Messaging
- Implemented `POST /api/messaging` to save messages to a thread.
- Implemented `GET /api/messaging` to retrieve message history.
- Automatically creates a thread if one does not already exist.
- Added a Quick Message panel to the scan completion screen.
- Patients can send a message to the clinic after completing a scan.
