# BRC Parkview Staff Manager

A staff management system for BRC Parkview Men's Shelter supervisors to track employee records, documents, performance, and growth potential.

## Features

- **Staff Profiles**: Full name, email, phone, start date, position
- **Employment Status**: Track Active, Probation, or Terminated status
- **Document Management**: Upload and organize files by category:
  - Infractions
  - Lateness records
  - Supervisions
  - Performance reviews
  - Other documents
- **Performance Tracking**: Rate staff performance (1-100)
- **Growth Potential**: Identify high-potential employees for promotions
- **Secure Login**: Password-protected access
- **Data Export**: Download all data as JSON backup

## Default Login

```
Username: admin
Password: admin123
```

**⚠️ Change your password after first login!**

---

## Option 1: Run Locally (Your Computer)

### Requirements
- Node.js 18 or higher (download from https://nodejs.org)

### Setup Steps

1. **Download and extract the project folder**

2. **Open Terminal/Command Prompt** and navigate to the folder:
   ```bash
   cd brc-staff-manager
   ```

3. **Install dependencies**:
   ```bash
   npm install
   ```

4. **Start the server**:
   ```bash
   npm start
   ```

5. **Open your browser** and go to:
   ```
   http://localhost:3000
   ```

The app will run as long as the terminal window stays open.

---

## Option 2: Deploy to the Cloud (Free Hosting)

### A) Railway (Recommended - Easiest)

1. Go to https://railway.app and sign up with GitHub
2. Click "New Project" → "Deploy from GitHub repo"
3. Connect your GitHub account and create a new repo with this code
4. Railway will automatically detect Node.js and deploy
5. Click "Generate Domain" to get your public URL
6. **Free tier**: 500 hours/month (enough for personal use)

### B) Render.com

1. Go to https://render.com and sign up
2. Click "New" → "Web Service"
3. Connect your GitHub repo or upload the code
4. Settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Click "Create Web Service"
6. **Free tier**: Spins down after 15 min inactivity (slow first load)

### C) Fly.io

1. Install Fly CLI: https://fly.io/docs/hands-on/install-flyctl/
2. Sign up: `fly auth signup`
3. In the project folder, run:
   ```bash
   fly launch
   ```
4. Follow the prompts (choose free tier)
5. Deploy: `fly deploy`
6. **Free tier**: 3 shared VMs

### D) Heroku (Paid)

1. Install Heroku CLI: https://devcenter.heroku.com/articles/heroku-cli
2. Login: `heroku login`
3. Create app:
   ```bash
   heroku create brc-staff-manager
   git push heroku main
   ```
4. **Pricing**: Starts at $5/month

---

## Option 3: Run on Your Own Server

If you have a VPS (DigitalOcean, Linode, AWS, etc.):

1. SSH into your server
2. Install Node.js:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```
3. Upload the project files
4. Install dependencies: `npm install`
5. Install PM2 (keeps app running):
   ```bash
   sudo npm install -g pm2
   pm2 start server.js --name "brc-staff"
   pm2 save
   pm2 startup
   ```
6. Set up Nginx as reverse proxy (optional, for HTTPS)

---

## Environment Variables (Optional)

For production, set these environment variables:

```bash
PORT=3000                           # Server port
SESSION_SECRET=your-secret-key-here # Change this for security!
```

---

## Data Storage

- **Database**: SQLite (stored in `data/staff.db`)
- **Uploaded Files**: Stored in `uploads/` folder
- **Backup**: Use "Export Data" feature regularly

---

## Changing the Admin Password

1. Log in with default credentials
2. The password can be changed via the database, or
3. Delete `data/staff.db` to reset (⚠️ loses all data)

---

## Support

For issues or questions, the system includes:
- Automatic data persistence
- File upload support (PDF, DOC, images)
- Mobile-responsive design
- Dark mode interface

---

## Security Notes

For production use:
1. Change the default password immediately
2. Set a strong `SESSION_SECRET` environment variable
3. Use HTTPS (Railway/Render provide this automatically)
4. Regularly backup your data using the Export feature
