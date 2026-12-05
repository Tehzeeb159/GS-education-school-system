# GS Education System – Put it online (step by step)

You do **not** need to write any code. You only need to create three free accounts and copy/paste a few things.
Set aside about **30–40 minutes** the first time.

**What you will end up with:** one website link (like `https://gs-education-system.onrender.com`) that works on
phones and laptops. You and your client log in with a username and password. All data is stored safely in an online
database, so it is the same on every device.

| Part | Website | What it is for |
|---|---|---|
| A | MongoDB Atlas | The database (stores all students, fees, marks…) |
| B | GitHub | Keeps the project files so the host can read them |
| C | Render | Runs the website and gives you the link |

Keep a notepad open. You will copy a few values into it.

---

## Part A – Create the database (MongoDB Atlas)

1. Go to **mongodb.com/atlas** and press **Try Free**. Sign up (Google sign-in is fine).
2. When asked to create a deployment, choose the **Free** option (called **M0**). Provider **AWS**, pick the region
   nearest to you (or Mumbai / Singapore). Press **Create**.
3. A box asks you to create a **database user**.
   - Username: `gsadmin`
   - Press **Autogenerate Secure Password**, then **Copy** it and paste it in your notepad. *(Use only letters and
     numbers if you can; if the password contains symbols like `@` or `/`, regenerate until it does not.)*
   - Press **Create Database User**.
4. In the left menu open **Network Access** → **Add IP Address** → **Allow Access From Anywhere** → **Confirm**.
   *(This is needed because the host's address changes. Your data is still protected by the database password.)*
5. In the left menu open **Database** → press **Connect** on your cluster → **Drivers**.
   Copy the long address that looks like:
   `mongodb+srv://gsadmin:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
6. Paste it in your notepad and make **two edits**:
   - Replace `<db_password>` with the password from step 3 (remove the `<` and `>` too).
   - Add the database name **`gs_education`** right after `.mongodb.net/` so it becomes:
     `mongodb+srv://gsadmin:YOURPASSWORD@cluster0.abcde.mongodb.net/gs_education?retryWrites=true&w=majority`

This final line is your **MONGODB_URI**. Keep it private.

---

## Part B – Upload the project to GitHub

1. Go to **github.com** and sign up (free).
2. Press the **+** at the top right → **New repository**. Name it `gs-education-system`. Choose **Private**.
   Press **Create repository**.
3. On the next page press **uploading an existing file**.
4. Unzip the project file on your computer. Open the unzipped folder, select **everything inside it**
   (the `client` folder, the `server` folder, `package.json`, `render.yaml`, etc.) and **drag them into the
   GitHub page**. Wait until all files finish uploading.
5. Press **Commit changes**.

> Check: on your repository page you should see the folders `client` and `server`, and files such as
> `package.json` and `render.yaml`.

---

## Part C – Publish it (Render)

1. Go to **render.com** and sign up with **Sign in with GitHub** (easiest).
2. Press **New +** → **Blueprint**. Allow Render to see your GitHub, then choose the `gs-education-system` repository.
3. Render shows a form with three empty boxes. Fill them in:
   - **MONGODB_URI** → paste the long address from Part A.
   - **ADMIN_USERNAME** → the username you want, for example `principal`.
   - **ADMIN_PASSWORD** → a strong password (at least 8 characters). Write it in your notepad.
   - Leave **ANTHROPIC_API_KEY** empty (optional, see the end).
4. Press **Apply** / **Deploy**. Wait about 3–5 minutes while it builds. When it says **Live**, press the link at the
   top (it ends in `.onrender.com`).
5. You will see the login page. Log in with the username and password from step 3.

**That link is what you give to your client.** Send them the username and password separately (for example, on
WhatsApp as a different message).

---

## Using it

- **Choose a campus** (Kids, Boys, Girls) after logging in. Each campus has its own data.
- **Change the password:** open a campus, press **Password** in the left menu (top bar on phones).
- **Log out:** press **Log out** in the same menu.
- **Backup:** press **Backup** inside each campus now and then. It downloads a file – keep it safe.
- **Add to phone home screen:** open the link on the phone, then use the browser menu → *Add to Home screen*.
  It will then open like an app.

### Moving your old data from the single HTML file
If you already entered students in the old `GS-Education-System.html` file:
1. Open that old file in the **same browser** where you used it. Open a campus and press **Backup**.
2. Open the new website, log in, open the **same campus**, press **Restore**, and choose that backup file.
3. Repeat for each campus.

---

## Good to know

- **Free plan sleeps.** On Render's free plan the website falls asleep after about 15 minutes with no visitors. The
  next person waits roughly 30–60 seconds for it to wake up; after that it is fast. For a real school (or a paying
  client) choose a paid Render plan so it is always awake: Render → your service → **Settings** → **Instance Type**.
- **One shared login.** Everyone who uses the same username sees everything. If you later need separate logins for
  the principal, accountant and teachers, that can be added.
- **Two people at once.** Changes made on one device appear on others within about 15 seconds. If two people edit the
  *same* record at the very same moment, the last save wins.
- **Costs.** MongoDB Atlas free (M0) and Render free are free to start; check each site for current limits and prices.
- **Custom address** (like `portal.yourschool.com`): in Render → **Settings** → **Custom Domains**.

### Optional: the "write with AI" buttons
Some screens (fee reminders, daily diary) have buttons that polish a message with AI. They only work if you add an
Anthropic API key. In Render → your service → **Environment** → add `ANTHROPIC_API_KEY` with your key. Everything else
works without it.

### If something goes wrong
- **Render says "Deploy failed":** open the **Logs** tab and send me the last 20 lines.
- **Login page says wrong password:** the first username/password are created only the first time the site starts.
  If you typed them wrongly in Render, open Atlas → **Browse Collections** → `gs_education` → `users`, delete the
  user, then in Render press **Manual Deploy → Restart** so it creates the login again from the Render settings.
- **"Could not load the records":** usually the MONGODB_URI is wrong (password not replaced, or database name missing).

---

## For developers (optional)

```
npm run build        # installs both parts and builds the React app
npm start            # runs Express (serves API + built React app)
npm run start:local  # same, reading settings from a local .env file
```
Stack: **MongoDB** (Mongoose) · **Express** (JWT login in an HttpOnly cookie, rate-limited, Helmet) ·
**React** (Vite) · **Node**. Data API: `/api/data/:campus/:collection/:id` (login required).
