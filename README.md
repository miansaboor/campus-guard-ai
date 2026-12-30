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

