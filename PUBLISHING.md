# Publishing The Monmouth App

The app now uses a small Node server and `db.json` so users, messages, and timetables are shared.

## Recommended: Render

Render is a good first host for this prototype because it can run the Node server and, with a persistent disk, keep `db.json` between deploys and restarts.

1. Put this folder in a GitHub repository.
2. Go to Render and create a new Web Service from that repository.
3. Use these settings:

```text
Runtime: Node
Build Command: npm install
Start Command: npm start
```

4. Add a persistent disk:

```text
Mount path: /opt/render/project/src/data
```

5. Add this environment variable:

```text
DATA_DIR=/opt/render/project/src/data
```

6. Deploy the service.

The public Render URL is the link you send to friends.

## Same Wi-Fi Testing

Run:

```powershell
node server.mjs
```

Then find your computer's local IP address:

```powershell
ipconfig
```

Friends on the same Wi-Fi can open:

```text
http://YOUR-IP-ADDRESS:5173
```

This only works while your computer is on and the server window is open.

## Files Needed

- `index.html`
- `styles.css`
- `script.js`
- `server.mjs`
- `package.json`
- `db.json`
- `assets/monmouth-logo.webp`

## Important

This is still a prototype. Passwords are saved in plain text in `db.json`, which is okay for testing with trusted friends but not safe for a real public app.
