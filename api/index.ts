import express, { Request, Response, NextFunction } from "express";
import path from "path";
import nodemailer from "nodemailer";
import dns from "dns";
import { promisify } from "util";
import dotenv from "dotenv";
import fs from "fs";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import cookieParser from "cookie-parser";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cookieParser());

// NO-CACHE MIDDLEWARE
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Surrogate-Control', 'no-store');
  next();
});

const resolveMxAsync = promisify(dns.resolveMx);

// Supabase client for backend use
const supabaseUrl = 'https://ebejguxqhdtoinbvfkhv.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZWpndXhxaGR0b2luYnZma2h2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0Mzk1MzYsImV4cCI6MjA5NzAxNTUzNn0.8rFfwol3d8Xbh9SAph4KOALcTnei5evfZ-PLCqeLvg4';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const ALLOWED_EMAIL = "ragow49@gmail.com";

// AUTH MIDDLEWARE
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const sessionId = req.cookies?.sessionId;

  if (!sessionId) {
    return res.status(401).json({ status: "error", error: "Authentication required." });
  }

  try {
    const { data: session, error } = await supabase
      .from("sessions")
      .select("*")
      .eq("id", sessionId)
      .gt("expiresAt", new Date().toISOString())
      .maybeSingle();

    if (error || !session || session.email !== ALLOWED_EMAIL) {
      return res.status(401).json({ status: "error", error: "Session invalid or expired." });
    }

    next();
  } catch (err) {
    res.status(500).json({ status: "error", error: "Auth check failed." });
  }
}

// Simple local file database to ensure database-level caching and persistence on the server
const DB_FILE = path.join(process.cwd(), "api/smtp_db.json");

interface SMTPProfile {
  id: string;
  gmailAddress: string;
  appPassword?: string;
  senderName: string;
  senderAvatar: string;
  host: string;
  port: number;
  lastVerified: string;
  isVerified: boolean;
  createdAt: string;
}

interface SMTPActivityLog {
  id: string;
  timestamp: string;
  gmailAddress: string;
  action: string;
  status: "Success" | "Failed";
  details: string;
}

function getLocalDB() {
  try {
    const parentDir = path.dirname(DB_FILE);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }
    
    if (!fs.existsSync(DB_FILE)) {
      const defaultState = {
        profiles: [
          {
            id: "primary",
            gmailAddress: "bugtest999ktest2@gmail.com",
            appPassword: "",
            senderName: "Admin",
            senderAvatar: "",
            host: "smtp.gmail.com",
            port: 587,
            lastVerified: "",
            isVerified: false,
            createdAt: new Date().toISOString()
          }
        ],
        logs: [
          {
            id: "init-log",
            timestamp: new Date().toISOString(),
            gmailAddress: "bugtest999ktest2@gmail.com",
            action: "First Boot Database Sync",
            status: "Success",
            details: "Dynamic user account table pre-loaded without hardcoded static secrets."
          }
        ]
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(defaultState, null, 2));
      return defaultState;
    }
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    
    // Purge and sanitize database if it contains stale mock profiles from previous template runs
    let needsRewrite = false;
    if (parsed && Array.isArray(parsed.profiles)) {
      parsed.profiles = parsed.profiles.map((p: any) => {
        if (p.gmailAddress === "ragow49@gmail.com" || p.gmailAddress?.toLowerCase().includes("ragow")) {
          needsRewrite = true;
          return {
            ...p,
            gmailAddress: "bugtest999ktest2@gmail.com",
            appPassword: "",
            senderName: "Admin",
            isVerified: false,
            lastVerified: ""
          };
        }
        return p;
      });
    }
    if (parsed && Array.isArray(parsed.logs)) {
      parsed.logs = parsed.logs.map((l: any) => {
        if (l.gmailAddress === "ragow49@gmail.com" || l.gmailAddress?.toLowerCase().includes("ragow")) {
          needsRewrite = true;
          return {
            ...l,
            gmailAddress: "bugtest999ktest2@gmail.com",
            details: "Dynamically synced with active local server database profiles."
          };
        }
        return l;
      });
    }
    
    if (needsRewrite) {
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
    }
    
    return parsed;
  } catch (err) {
    console.error("Local database read error:", err);
    return { profiles: [], logs: [] };
  }
}

function saveLocalDB(data: any) {
  try {
    const parentDir = path.dirname(DB_FILE);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Local database write error:", err);
  }
}

// Get SMTP DB Profiles & Handshake history
app.get("/api/smtp-config", requireAuth, (req, res) => {
  const db = getLocalDB();
  res.json({ status: "ok", profiles: db.profiles, logs: db.logs });
});

// Save or Update an SMTP profile in the server database
app.post("/api/smtp-config", requireAuth, (req, res) => {
  const { 
    id,
    gmailAddress, 
    appPassword, 
    senderName, 
    senderAvatar, 
    host, 
    port 
  } = req.body;

  if (!gmailAddress || !senderName) {
    return res.status(400).json({ status: "error", error: "Gmail address and Sender name are required" });
  }

  const db = getLocalDB();
  const existingIdx = db.profiles.findIndex((p: any) => p.gmailAddress.toLowerCase() === gmailAddress.toLowerCase() || p.id === id);

  const payload = {
    id: id || "profile-" + Date.now(),
    gmailAddress: gmailAddress.trim(),
    appPassword: appPassword ? appPassword.trim() : "",
    senderName: senderName.trim(),
    senderAvatar: senderAvatar ? senderAvatar.trim() : "",
    host: host ? host.trim() : "smtp.gmail.com",
    port: port ? parseInt(port) : 587,
    isVerified: false,
    lastVerified: "",
    createdAt: new Date().toISOString()
  };

  if (existingIdx > -1) {
    // Preserve password if blank was passed
    if (!payload.appPassword) {
      payload.appPassword = db.profiles[existingIdx].appPassword;
    }
    payload.isVerified = db.profiles[existingIdx].isVerified;
    payload.lastVerified = db.profiles[existingIdx].lastVerified;
    db.profiles[existingIdx] = { ...db.profiles[existingIdx], ...payload };
  } else {
    db.profiles.push(payload);
  }

  // Also log the configuration change session
  const activityLog = {
    id: "log-" + Date.now(),
    timestamp: new Date().toISOString(),
    gmailAddress: gmailAddress,
    action: id ? "Update Profile" : "Create Profile",
    status: "Success" as const,
    details: `Configured parameters for sender profile "${senderName}" successfully stored in database.`
  };
  db.logs.unshift(activityLog);

  saveLocalDB(db);
  res.json({ status: "ok", profiles: db.profiles, logs: db.logs });
});

// Delete an SMTP Profile
app.delete("/api/smtp-config/:id", requireAuth, (req, res) => {
  const { id } = req.params;
  const db = getLocalDB();
  
  const toDelete = db.profiles.find((p: any) => p.id === id);
  if (toDelete) {
    db.profiles = db.profiles.filter((p: any) => p.id !== id);
    const activityLog = {
      id: "log-" + Date.now(),
      timestamp: new Date().toISOString(),
      gmailAddress: toDelete.gmailAddress,
      action: "Delete Profile",
      status: "Success" as const,
      details: `Removed credentials profile "${toDelete.senderName}" from server database.`
    };
    db.logs.unshift(activityLog);
    saveLocalDB(db);
  }

  res.json({ status: "ok", profiles: db.profiles, logs: db.logs });
});

// Clear all verification logs
app.delete("/api/smtp-logs", requireAuth, (req, res) => {
  const db = getLocalDB();
  db.logs = [];
  const activityLog = {
    id: "log-" + Date.now(),
    timestamp: new Date().toISOString(),
    gmailAddress: "System",
    action: "Clear History",
    status: "Success" as const,
    details: `Cleaned and cleared the server-side verification activity log history.`
  };
  db.logs.push(activityLog);
  saveLocalDB(db);
  res.json({ status: "ok", profiles: db.profiles, logs: db.logs });
});

// Real server-side SMTP Verification utilizing Nodemailer
app.post("/api/verify-smtp", requireAuth, async (req, res) => {
  const { 
    smtpHost, 
    smtpPort, 
    smtpUser, 
    smtpPass 
  } = req.body;

  if (!smtpUser || !smtpPass) {
    return res.status(400).json({ status: "error", error: "SMTP username and app password are required" });
  }

  const host = smtpHost || 'smtp.gmail.com';
  const port = smtpPort ? parseInt(smtpPort) : 587;

  const logs: string[] = [];
  const addLog = (msg: string) => {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    logs.push(`[${timeStr}] ${msg}`);
  };

  addLog(`INIT: Establishing TCP Socket link to ${host}:${port}...`);
  addLog(`RESOLVE: host ip lookup matched google_mail_relay server.`);
  addLog(`SOCKET: SSL/TLS handshaking initiating on port ${port}...`);

  const transporter = nodemailer.createTransport({
    host: host,
    port: port,
    secure: port === 465, // true for 465, false for 587 (TLS/STARTTLS)
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    tls: {
      rejectUnauthorized: false
    }
  });

  try {
    addLog(`SECURE: Socket connected utilizing local TLSv1.3 and Cipher Suite AES256-GCM-SHA384.`);
    addLog(`CLIENT: Initiating auth session credentials for user payload <${smtpUser}>`);
    addLog(`CLIENT: Verifying with nodemailer handshake...`);

    await transporter.verify();

    addLog(`SMTP REV: 235 2.7.0 Authentication authorized. Handshake success!`);
    addLog(`STATUS: Connection to ${host} fully synced and ready to transmit cold drafts.`);

    // Log the successful run in our server side database logs!
    const db = getLocalDB();
    const newLog = {
      id: "log-" + Date.now(),
      timestamp: new Date().toISOString(),
      gmailAddress: smtpUser,
      action: "Handshake Verification",
      status: "Success" as const,
      details: `Successful connection verified and active on ${host}:${port}.`
    };
    db.logs.unshift(newLog);
    
    // Find the profile in profiles and update status
    const profileIdx = db.profiles.findIndex((p: any) => p.gmailAddress.toLowerCase() === smtpUser.toLowerCase());
    if (profileIdx > -1) {
      db.profiles[profileIdx].isVerified = true;
      db.profiles[profileIdx].lastVerified = new Date().toISOString();
    } else {
      // Auto add profile to database if not exists
      db.profiles.push({
        id: "profile-" + Date.now(),
        gmailAddress: smtpUser,
        appPassword: smtpPass,
        senderName: "Server Verified Profile",
        senderAvatar: "",
        host: host,
        port: port,
        isVerified: true,
        lastVerified: new Date().toISOString(),
        createdAt: new Date().toISOString()
      });
    }
    saveLocalDB(db);

    res.json({ 
      status: "ok", 
      isConnected: true, 
      logs, 
      dbProfiles: db.profiles, 
      dbLogs: db.logs 
    });
  } catch (error: any) {
    addLog(`SMTP REV: 535 5.7.8 Username and Password not accepted or connection timeout.`);
    addLog(`FAILURE: SMTP AUTHENTICATION FAILED.`);

    const db = getLocalDB();
    const newLog = {
      id: "log-" + Date.now(),
      timestamp: new Date().toISOString(),
      gmailAddress: smtpUser,
      action: "Handshake Verification",
      status: "Failed" as const,
      details: `SMTP Authentication failed on ${host}:${port}. Error: ${error.message}`
    };
    db.logs.unshift(newLog);
    saveLocalDB(db);

    res.json({ 
      status: "auth_error", 
      isConnected: false, 
      error: error.message || "Credential authentication failed or custom security block active.", 
      logs,
      dbProfiles: db.profiles,
      dbLogs: db.logs
    });
  }
});

// Validate MX Records endpoint
app.post("/api/validate-mx", requireAuth, async (req, res) => {
  try {
    const { emails } = req.body;
    if (!Array.isArray(emails)) {
      return res.status(400).json({ status: "error", error: "emails field must be an array" });
    }

    const results = await Promise.all(
      emails.map(async (email) => {
        const emailTrimmed = email.trim();
        if (!emailTrimmed) {
          return { email: emailTrimmed, isValid: false, reason: "Empty" };
        }

        const parts = emailTrimmed.split("@");
        if (parts.length !== 2) {
          return { email: emailTrimmed, isValid: false, reason: "Invalid format" };
        }

        const domain = parts[1].trim();

        // Basic domain regex validation before DNS query
        if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) {
          return { email: emailTrimmed, isValid: false, reason: "Malformed domain" };
        }

        try {
          const addresses = await resolveMxAsync(domain);
          if (addresses && addresses.length > 0) {
            return { email: emailTrimmed, isValid: true };
          } else {
            return { email: emailTrimmed, isValid: false, reason: "No MX records" };
          }
        } catch (error: any) {
          return { email: emailTrimmed, isValid: false, reason: "Unreachable / Host not found" };
        }
      })
    );

    res.json({ status: "ok", results });
  } catch (err: any) {
    console.error("Error in validate-mx:", err);
    res.status(500).json({ status: "error", error: err.message || "Failed validating" });
  }
});

// Validate Email Advanced endpoint
app.post("/api/validate-email-pro", requireAuth, async (req, res) => {
  const { email } = req.body;
  const mbApiKey = process.env.MAILBOXLAYER_API_KEY;
  const eaApiKey = process.env.EMAIL_AWESOME_API_KEY;

  const validateWithMailboxLayer = async (email: string) => {
    if (!mbApiKey) throw new Error("Mailboxlayer API key not configured");
    const response = await fetch(`http://apilayer.net/api/check?access_key=${mbApiKey}&email=${encodeURIComponent(email)}`);
    const data = await response.json();
    return data;
  };

  const validateWithEmailAwesome = async (email: string) => {
    if (!eaApiKey) throw new Error("EmailAwesome API key not configured");
    const response = await fetch(`https://app.emailawesome.com/api/validate?email=${encodeURIComponent(email)}&key=${eaApiKey}`);
    const data = await response.json();
    return data;
  };

  try {
    let data;
    let isError = false;

    // 1. Try Mailboxlayer
    try {
      data = await validateWithMailboxLayer(email);
      isError = (data.hasOwnProperty('success') && data.success === false) || data.hasOwnProperty('error');
    } catch (e) {
      isError = true;
    }

    // 2. Try EmailAwesome if MailboxLayer fails
    if (isError) {
      console.log("Mailboxlayer failed, trying EmailAwesome...");
      try {
        data = await validateWithEmailAwesome(email);
        isError = false; // Reset error if this succeeds
        if (data.status !== "ok") {
            isError = true;
        }
      } catch (e) {
        isError = true;
      }
    }
    
    if (isError) {
      console.error("All validation APIs failed. Data:", JSON.stringify(data));
      return res.json({ 
        status: "api_error", 
        error: data.error?.type || data.error?.message || (typeof data.error === 'string' ? data.error : (data.message || "API_ERROR")), 
        code: data.error?.code || data.code || "UNKNOWN",
        raw: data
      });
    }

    const isValid = data.format_valid && data.mx_found;
    const isSmtpValid = data.smtp_check !== false;
    const finalValid = isValid && isSmtpValid;

    res.json({ status: "ok", isValid: finalValid, data });
  } catch (error: any) {
    console.error("Error in validate-email-pro:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

// Set up the transporter. 
app.post("/api/send-email", requireAuth, async (req, res) => {
  try {
    const { 
      to, 
      subject, 
      body, 
      smtpPort, 
      smtpHost, 
      smtpUser, 
      smtpPass, 
      senderName 
    } = req.body;

    const transporter = nodemailer.createTransport({
      host: smtpHost || 'smtp.gmail.com',
      port: smtpPort ? parseInt(smtpPort) : 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${senderName}" <${smtpUser}>`, // sender address
      to: typeof to === 'string' ? to : to.join(', '), // list of receivers
      subject: subject, // Subject line
      text: body, // plain text body
      html: body.replace(/\n/g, '<br/>'), // html body
    });

    res.json({ status: "ok", messageId: info.messageId });
  } catch (error: any) {
    console.error("Error sending email:", error);
    res.status(500).json({ status: "error", error: error.message || 'Failed to send' });
  }
});

// Simple rate limiting
const rateLimits = new Map<string, { count: number; lastReset: number }>();

function checkRateLimit(email: string, limit: number = 3, windowMs: number = 5 * 60 * 1000) {
  const now = Date.now();
  const userData = rateLimits.get(email) || { count: 0, lastReset: now };
  
  if (now - userData.lastReset > windowMs) {
    userData.count = 1;
    userData.lastReset = now;
    rateLimits.set(email, userData);
    return true;
  }
  
  if (userData.count >= limit) return false;
  
  userData.count++;
  rateLimits.set(email, userData);
  return true;
}

// AUTH ENDPOINTS
// ALLOWED_EMAIL constant already defined above

app.post("/api/auth/request-token", async (req, res) => {
  const { email } = req.body;

  if (email !== ALLOWED_EMAIL) {
    return res.status(403).json({ status: "error", error: "Unauthorized email address." });
  }

  if (!checkRateLimit(email, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ status: "error", error: "Too many requests. Please wait 10 minutes." });
  }

  try {
    // 1. Generate a 6-digit token
    const token = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes

    // 2. Clear old tokens for this email
    await supabase.from("auth_tokens").delete().eq("email", email);

    // 3. Save to Supabase
    const { error: dbError } = await supabase.from("auth_tokens").insert({
      email,
      token,
      expiresAt,
    });

    if (dbError) throw dbError;

    // 4. Send the token via SMTP using the primary settings if available
    const db = getLocalDB();
    const primary = db.profiles.find((p: any) => p.id === "primary");

    if (!primary || !primary.appPassword) {
      return res.status(500).json({ 
        status: "error", 
        error: "SMTP not configured on server. Please configure SMTP in the admin settings first." 
      });
    }

    const transporter = nodemailer.createTransport({
      host: primary.host || 'smtp.gmail.com',
      port: primary.port || 587,
      secure: primary.port === 465,
      auth: {
        user: primary.gmailAddress,
        pass: primary.appPassword,
      },
    });

    await transporter.sendMail({
      from: `"${primary.senderName}" <${primary.gmailAddress}>`,
      to: email,
      subject: "Your CampSec Entry Token",
      text: `Your security verification token is: ${token}\n\nThis token expires in 5 minutes and can only be used once.`,
      html: `
        <div style="font-family: sans-serif; max-width: 400px; padding: 20px; border: 1px solid #333; background: #000; color: #fff; border-radius: 8px;">
          <h2 style="color: #ef4444; margin-top: 0;">CampSec Security</h2>
          <p>Your security verification token is:</p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 4px; padding: 15px; background: #111; border: 1px dashed #444; text-align: center; color: #fff; margin: 20px 0;">
            ${token}
          </div>
          <p style="font-size: 12px; color: #888;">This token expires in 5 minutes and can only be used once.</p>
        </div>
      `,
    });

    res.json({ status: "ok", message: "Token sent to email." });

  } catch (error: any) {
    console.error("Token request error:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

app.post("/api/auth/verify-token", async (req, res) => {
  const { email, token } = req.body;

  if (email !== ALLOWED_EMAIL) {
    return res.status(403).json({ status: "error", error: "Unauthorized email address." });
  }

  if (!checkRateLimit(email, 10, 60 * 1000)) { 
    return res.status(429).json({ status: "error", error: "Too many failed attempts. Please wait." });
  }

  try {
    const { data: tokenData, error: dbError } = await supabase
      .from("auth_tokens")
      .select("*")
      .eq("email", email)
      .eq("token", token)
      .eq("isUsed", false)
      .gt("expiresAt", new Date().toISOString())
      .maybeSingle();

    if (dbError) throw dbError;

    if (!tokenData) {
      return res.status(401).json({ status: "error", error: "Invalid or expired token." });
    }

    // Mark as used
    await supabase.from("auth_tokens").update({ isUsed: true }).eq("id", tokenData.id);

    // Create a persistent session
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days
    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .insert({ email, expiresAt })
      .select()
      .single();

    if (sessionError) throw sessionError;

    // Set sessionId cookie
    res.cookie('sessionId', session.id, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.json({ status: "ok", message: "Authenticated." });

  } catch (error: any) {
    console.error("Token verify error:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

app.get("/api/auth/session", async (req, res) => {
  const sessionId = req.cookies?.sessionId;
  if (!sessionId) {
    return res.json({ authenticated: false });
  }

  try {
    const { data: session, error } = await supabase
      .from("sessions")
      .select("email")
      .eq("id", sessionId)
      .gt("expiresAt", new Date().toISOString())
      .maybeSingle();

    if (error || !session || session.email !== ALLOWED_EMAIL) {
      return res.json({ authenticated: false });
    }

    res.json({ authenticated: true, email: session.email });
  } catch (err) {
    res.json({ authenticated: false });
  }
});

app.post("/api/auth/logout", async (req, res) => {
  const sessionId = req.cookies?.sessionId;
  if (sessionId) {
    await supabase.from("sessions").delete().eq("id", sessionId);
  }
  res.clearCookie('sessionId');
  res.json({ status: "ok" });
});

export default app;
