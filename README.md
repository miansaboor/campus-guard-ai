<<<<<<< HEAD
# Campus Guard AI (frontend prototype)
Windows: install Node.js LTS, extract the zip, double-click start.bat. Internet is needed for npm install and the AI models.
Other: `npm install`, `npm run dev`.
Demo logins: admin@demo.test / staff@demo.test, password demo123.

## Limits
- Data is stored in this browser only; no backend yet.
- Detection: COCO-SSD (person, knife), OWL-ViT (cigarette, gun; experimental), fight is a movement heuristic.
- AI Detection settings are stored per browser. No face recognition.
- Not built: global search, real multi-camera streams, live QR camera scan, severity filters in Analytics, backend.

## Backend contract (FastAPI)
- POST /auth/login {email,password} -> {email,role: admin|staff}; sets HttpOnly cookie
- POST /auth/logout
- GET /alerts -> [{id,type,camera,severity,time,status,reviewer?,reviewedAt?,remarks?}]
- PATCH /alerts/{id}/review {status,remarks}; server sets reviewer and time from session
- GET /zones; PUT /zones/{id} (create or update) {id,name,camera,points:[{x,y}] normalised 0-1,active}; DELETE /zones/{id}
- Server must enforce roles on every endpoint.
=======
# campus-guard-ai
>>>>>>> 94b0bb28be16f1c4610ee9cc2767acbfc1f1f7e7
