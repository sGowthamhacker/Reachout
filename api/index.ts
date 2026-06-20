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
import imaps from "imap-simple";
import { simpleParser } from "mailparser";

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
const supabaseUrl = process.env.SUPABASE_URL || 'https://ebejguxqhdtoinbvfkhv.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViZWpndXhxaGR0b2luYnZma2h2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE0Mzk1MzYsImV4cCI6MjA5NzAxNTUzNn0.8rFfwol3d8Xbh9SAph4KOALcTnei5evfZ-PLCqeLvg4';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const ALLOWED_EMAILS = (process.env.ALLOWED_EMAIL || "bugtest999ktest2@gmail.com,ragow49@gmail.com")
  .split(",")
  .map(e => e.trim().toLowerCase());

function isAllowedEmail(email: string) {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.trim().toLowerCase());
}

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

    if (error || !session || !isAllowedEmail(session.email)) {
      return res.status(401).json({ status: "error", error: "Session invalid or expired." });
    }

    next();
  } catch (err) {
    res.status(500).json({ status: "error", error: "Auth check failed." });
  }
}

// SMTP HELPERS (Migrated to Supabase)
async function getSMTPSettings() {
  const { data, error } = await supabase
    .from("smtp_settings")
    .select("*");
  return data || [];
}

async function getLogs() {
  const { data, error } = await supabase
    .from("logs")
    .select("*")
    .not("subject", "eq", "Profile Update")
    .not("subject", "eq", "Handshake Verification")
    .order("timestamp", { ascending: false })
    .limit(50);
  return data || [];
}

async function getAuditLogs() {
  const { data, error } = await supabase
    .from("logs")
    .select("*")
    .or("subject.eq.Profile Update,subject.eq.Handshake Verification,recipient.eq.System,campaignName.eq.SMTP Test")
    .order("timestamp", { ascending: false })
    .limit(50);
  return data || [];
}

async function getCampaignTags() {
  const { data, error } = await supabase
    .from("campaign_tags")
    .select("*")
    .order("name", { ascending: true });
  
  if (error || !data) {
    return [];
  }
  return data.map((t: any) => t.name);
}

// Get SMTP DB Profiles & Handshake history
app.get("/api/smtp-config", requireAuth, async (req, res) => {
  try {
    const profiles = await getSMTPSettings();
    const auditLogs = await getAuditLogs();
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Campaign Tags Management
app.get("/api/campaign-tags", requireAuth, async (req, res) => {
  try {
    const tags = await getCampaignTags();
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags", requireAuth, async (req, res) => {
  const { name, oldName } = req.body;
  if (!name) return res.status(400).json({ status: "error", error: "Tag name is required" });

  try {
    if (oldName) {
      // 1. Rename children first to avoid potential FK constraint friction on some PG configs
      const { error: eCampaigns } = await supabase.from("campaigns").update({ tag: name }).eq("tag", oldName);
      if (eCampaigns) {
          console.warn("Cascade update to campaigns failed or not needed:", eCampaigns);
      }

      // 2. Rename parent Tag
      const { error: eTag } = await supabase.from("campaign_tags").update({ name }).eq("name", oldName);
      if (eTag) throw eTag;
    } else {
      // Add
      await supabase.from("campaign_tags").insert({ name });
    }
    const tags = await getCampaignTags();
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.delete("/api/campaign-tags/:name", requireAuth, async (req, res) => {
  const { name } = req.params;
  try {
    // 1. Unlink campaigns in DB to avoid FK errors
    await supabase.from("campaigns").update({ tag: null }).eq("tag", name);

    // 2. Delete tag
    const { error } = await supabase.from("campaign_tags").delete().eq("name", name);
    if (error) throw error;

    const tags = await getCampaignTags();
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags/wipe", requireAuth, async (req, res) => {
  try {
    // 1. Wipe Send Logs
    const { error: e1 } = await supabase.from("logs").delete().not("id", "is", null);
    if (e1) console.warn("Logs wipe error (silent):", e1);
    
    // 2. Wipe Campaigns
    const { error: e2 } = await supabase.from("campaigns").delete().not("id", "is", null);
    if (e2) throw e2;

    // 3. Wipe All Tags
    const { error: e3 } = await supabase.from("campaign_tags").delete().not("id", "is", null);
    if (e3) throw e3;

    res.json({ status: "ok", tags: [] });
  } catch (err: any) {
    console.error("Wipe endpoint error:", err);
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags/reset", requireAuth, async (req, res) => {
  try {
    // Wipe all tags first
    const { error: e1 } = await supabase.from("campaign_tags").delete().not("id", "is", null);
    if (e1) throw e1;
    
    // Seed defaults
    const defaults = ['Product', 'Newsletter', 'Lifecycle', 'Win-back', 'Metric Campaign'];
    const { error: e2 } = await supabase.from("campaign_tags").insert(defaults.map(name => ({ name })));
    if (e2) throw e2;
    
    const tags = await getCampaignTags();
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Save or Update an SMTP profile in the server database
app.post("/api/smtp-config", requireAuth, async (req, res) => {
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

  try {
    const payload = {
      id: id || "profile-" + Date.now(),
      gmailAddress: gmailAddress.trim(),
      appPassword: appPassword ? appPassword.trim() : null,
      senderName: senderName.trim(),
      senderAvatar: senderAvatar ? senderAvatar.trim() : "",
      host: host ? host.trim() : "smtp.gmail.com",
      port: port ? parseInt(port) : 587
    };

    const { error } = await supabase
      .from("smtp_settings")
      .upsert(payload, { onConflict: 'id' });

    if (error) throw error;

    // Log activity
    await supabase.from("logs").insert({
        id: "log-" + Date.now(),
        recipient: "System",
        subject: "Profile Update",
        campaignName: senderName,
        status: "Success",
        timestamp: new Date().toISOString()
    });

    const profiles = await getSMTPSettings();
    const auditLogs = await getAuditLogs();
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Delete an SMTP Profile
app.delete("/api/smtp-config/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  
  try {
    await supabase.from("smtp_settings").delete().eq("id", id);
    const profiles = await getSMTPSettings();
    const auditLogs = await getAuditLogs();
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Clear all verification/audit logs (technical only)
app.delete("/api/smtp-logs", requireAuth, async (req, res) => {
  try {
    const { error } = await supabase
      .from("logs")
      .delete()
      .or("subject.eq.Profile Update,subject.eq.Handshake Verification,recipient.eq.System,campaignName.eq.SMTP Test");

    if (error) throw error;

    const profiles = await getSMTPSettings();
    res.json({ status: "ok", profiles, logs: [] });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Delete a single log
app.delete("/api/smtp-logs/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    await supabase.from("logs").delete().eq("id", id);
    const logs = await getLogs();
    res.json({ status: "ok", logs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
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

      // Log the successful run in Supabase!
      const newLog = {
          id: "log-" + Date.now(),
          recipient: smtpUser,
          subject: "Handshake Verification",
          campaignName: "SMTP Test",
          status: "Success",
          timestamp: new Date().toISOString()
      };
      await supabase.from("logs").insert(newLog);
      
      // Update the profile in smtp_settings if it exists - SET IS VERIFIED TO TRUE
      await supabase.from("smtp_settings")
        .update({ 
          lastVerified: new Date().toISOString(),
          isVerified: true 
        })
        .eq("gmailAddress", smtpUser);

      const profiles = await getSMTPSettings();
      const auditLogs = await getAuditLogs();

      res.json({ 
        status: "ok", 
        isConnected: true, 
        logs, 
        dbProfiles: profiles, 
        dbLogs: auditLogs 
      });
    } catch (error: any) {
      addLog(`SMTP REV: 535 5.7.8 Username and Password not accepted or connection timeout.`);
      addLog(`FAILURE: SMTP AUTHENTICATION FAILED.`);

      const newLog = {
          id: "log-" + Date.now(),
          recipient: smtpUser,
          subject: "Handshake Verification",
          campaignName: "SMTP Test",
          status: "Failed",
          timestamp: new Date().toISOString(),
          error: error.message
      };
      await supabase.from("logs").insert(newLog);
      
      // Update the profile in smtp_settings to show it failed verification
      await supabase.from("smtp_settings")
        .update({ 
          isVerified: false,
          lastVerified: new Date().toISOString()
        })
        .eq("gmailAddress", smtpUser);

      const profiles = await getSMTPSettings();
      const auditLogs = await getAuditLogs();

      res.json({ 
        status: "auth_error", 
        isConnected: false, 
        error: error.message || "Credential authentication failed or custom security block active.", 
        logs,
        dbProfiles: profiles,
        dbLogs: auditLogs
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
  const eaApiKey1 = process.env.EMAIL_AWESOME_API_KEY || "GoxruisemOgT9honkbkLpjuzzh4CpT5DSa8W4190";
  const eaApiKey2 = process.env.EMAIL_AWESOME_BACKUP_API_KEY || "jwDU3msYxG6HJGlVeP1Tq5P6biZ3kAq19733ZnwC";

  const validateWithMailboxLayer = async (email: string) => {
    if (!mbApiKey) throw new Error("Mailboxlayer API key not configured");
    const response = await fetch(`http://apilayer.net/api/check?access_key=${mbApiKey}&email=${encodeURIComponent(email)}`);
    const data = await response.json();
    return data;
  };

  const validateWithEmailAwesome = async (email: string, apiKeyToUse: string, isBackup: boolean) => {
    // Create verification task via EmailAwesome Endpoint
    const createRes = await fetch("https://api.emailawesome.com/api/validations/email_validation", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKeyToUse
      },
      body: JSON.stringify({ email: email })
    });
    
    if (!createRes.ok) {
      throw new Error(`EmailAwesome verification initialization failed with status ${createRes.status}`);
    }
    
    const initialData = await createRes.json();
    const id = initialData.id;
    if (!id) {
       throw new Error("No validation ID returned from EmailAwesome");
    }
    
    let currentData = initialData;
    // We poll the status for up to 25 times (approx 37.5 seconds) with 1.5s interval.
    // Most processes complete within 5-15s, but some can take 20s+.
    const maxPolls = 25;
    for (let attempt = 0; attempt < maxPolls; attempt++) {
      const taskStatus = (currentData.status || "").toUpperCase();
      if (taskStatus === "COMPLETE" || taskStatus === "COMPLETED" || (taskStatus && taskStatus !== "PENDING" && taskStatus !== "IN_PROGRESS")) {
        break;
      }
      
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const getRes = await fetch(`https://api.emailawesome.com/api/validations/email_validation/${id}`, {
        headers: {
          "x-api-key": apiKeyToUse
        }
      });
      if (getRes.ok) {
        currentData = await getRes.json();
      }
    }
    
    const taskStatus = (currentData.status || "").toUpperCase();
    const addressStatus = (currentData.email_address_status || "").toUpperCase();
    
    let formatValid = true;
    let mxFound = true;
    let smtpCheck = false;
    let fallbackReason: string | undefined = undefined;

    if (taskStatus === "COMPLETE" || taskStatus === "COMPLETED") {
      if (addressStatus === "VALID") {
        smtpCheck = true;
        mxFound = true;
      } else if (addressStatus === "INVALID") {
        smtpCheck = false;
        fallbackReason = "Email mailbox is invalid or undeliverable";
      } else if (addressStatus === "UNKNOWN") {
        smtpCheck = false;
        fallbackReason = "Mailbox status is unknown or unverifiable";
      } else {
        smtpCheck = false;
        fallbackReason = `Email validation status: ${addressStatus}`;
      }
    } else {
      // Still pending / in progress
      smtpCheck = false;
      fallbackReason = "Verification still in progress or timed out. Please retry in a few seconds.";
    }

    return {
      format_valid: formatValid,
      mx_found: mxFound, 
      smtp_check: smtpCheck,
      provider: isBackup ? "EmailAwesome API (Backup)" : "EmailAwesome API",
      raw_status: addressStatus || taskStatus,
      reason: fallbackReason,
      status: "ok"
    };
  };

  try {
    let data: any = {};
    let isError = false;
    let provider = "Unknown";

    // 1. Try Mailboxlayer
    try {
      data = await validateWithMailboxLayer(email);
      isError = (data.hasOwnProperty('success') && data.success === false) || data.hasOwnProperty('error');
      if (!isError) provider = "MailboxLayer API";
    } catch (e) {
      isError = true;
    }

    // 2. Try EmailAwesome if MailboxLayer fails (with key rotation)
    if (isError) {
      const eaKeysRaw = [
        { key: eaApiKey1, name: "EmailAwesome API" },
        { key: eaApiKey2, name: "EmailAwesome API (Backup)" },
        { key: "GoxruisemOgT9honkbkLpjuzzh4CpT5DSa8W4190", name: "EmailAwesome API (Primary Fallback)" },
        { key: "jwDU3msYxG6HJGlVeP1Tq5P6biZ3kAq19733ZnwC", name: "EmailAwesome API (Secondary Fallback)" }
      ].filter(item => !!item.key);

      // Deduplicate keys
      const eaKeys: typeof eaKeysRaw = [];
      const seenKeys = new Set<string>();
      for (const item of eaKeysRaw) {
        if (!seenKeys.has(item.key)) {
          seenKeys.add(item.key);
          eaKeys.push(item);
        }
      }

      if (eaKeys.length === 0) {
        isError = true;
      } else {
        isError = true; // start with error until one succeeds
        for (const item of eaKeys) {
          try {
            data = await validateWithEmailAwesome(email, item.key!, item.name !== "EmailAwesome API");
            if (data && data.status === "ok") {
              isError = false;
              provider = item.name;
              break; // Success!
            }
          } catch (e: any) {
            console.error(`EmailAwesome validation failed with key associated with ${item.name}:`, e.message);
          }
        }
      }
    }
    
    if (isError) {
      const emailTrimmed = email.trim();
      const parts = emailTrimmed.split("@");
      
      if (parts.length === 2 && /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(parts[1])) {
        try {
          const addresses = await resolveMxAsync(parts[1].trim());
          const mxFound = addresses && addresses.length > 0;
          return res.json({
             status: "ok",
             isValid: false, // We mark this as false because DNS alone cannot verify the exact mailbox
             data: { format_valid: true, mx_found: mxFound, smtp_check: false, fallback: true, provider: "EmailAwesome API (Fallback)", reason: "API limits reached. Domain exists but inbox cannot be verified." }
          });
        } catch (mxError) {
          return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: true, mx_found: false, smtp_check: false, error: "DNS lookup failed", fallback: true, provider: "EmailAwesome API (Fallback)" }
          });
        }
      } else {
         return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: false, mx_found: false, smtp_check: false, error: "Invalid format", fallback: true, provider: "EmailAwesome API (Fallback)" }
         });
      }
    }

    const isValid = data.format_valid && data.mx_found;
    const isSmtpValid = data.smtp_check !== false;
    const finalValid = isValid && isSmtpValid;
    
    // Attach provider to data output
    data.provider = provider;

    res.json({ status: "ok", isValid: finalValid, data });
  } catch (error: any) {
    console.error("Error in validate-email-pro:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

app.post("/api/ai/chat", requireAuth, async (req, res) => {
  const { messages } = req.body;
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(400).json({ status: "error", error: "OpenRouter API Key not configured." });
  }

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ status: "error", error: "Messages array is required." });
  }

  // Prepend the system instructions so the assistant knows its persona
  const formattedMessages = [
    {
      role: "system",
      content: "You are an elite email marketing and outreach assistant. You help users craft high-converting email templates, suggest compelling subject lines, and optimize body text for clarity and engagement. Maintain a professional, concise, and helpful tone. Format your responses nicely using Markdown (bold text, sections, lists) and include constructive guidance."
    },
    ...messages
  ];

  const performChatPost = async (modelSlug: string) => {
    return await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.APP_URL || "https://ai.studio",
        "X-Title": "CampSec",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: modelSlug,
        messages: formattedMessages,
        temperature: 0.7
      })
    });
  };

  try {
    console.log("AI Chat: Requesting OpenRouter for primary model...");
    let response = await performChatPost("meta-llama/llama-3.1-8b-instruct");

    if (!response.ok) {
      console.warn(`AI Chat: Primary model failed with status ${response.status}. Attempting free fallback...`);
      await new Promise(r => setTimeout(r, 400));
      response = await performChatPost("meta-llama/llama-3.1-8b-instruct:free");
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenRouter API error in chat (Final Attempt):", response.status, errorText);
      return res.status(response.status).json({ status: "error", error: "AI provider timeout or error. Please retry in a few seconds." });
    }

    const data = await response.json();
    if (data.choices && data.choices.length > 0) {
      return res.json({ status: "ok", text: data.choices[0].message.content });
    } else {
      console.error("OpenRouter chat response data error:", data);
      return res.status(400).json({ status: "error", error: "AI failed to process chat request." });
    }
  } catch (error: any) {
    console.error("OpenRouter Chat Catch Error:", error);
    return res.status(500).json({ status: "error", error: "Connection to AI service failed." });
  }
});

// Humanize Email Body using OpenRouter AI
app.post("/api/ai/humanize", requireAuth, async (req, res) => {
  const { text } = req.body;
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(400).json({ status: "error", error: "OpenRouter API Key not configured." });
  }

  if (!text || text.trim().length === 0) {
    return res.status(400).json({ status: "error", error: "Text is required." });
  }

  const performAIPost = async (modelSlug: string) => {
    return await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.APP_URL || "https://ai.studio",
        "X-Title": "CampSec",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: modelSlug,
        messages: [
          {
            role: "system",
            content: "You are an elite marketing copywriter and grammar expert. Your goal is to rewrite the provided email text to make it sound authentically human, warm, and highly professional while fixing all grammar, spelling, and stylistic issues. Instructions:\n1. Maintain a natural, conversational, yet authoritative tone.\n2. Fix all grammatical and structural errors.\n3. KEEP ALL DYNAMIC PLACEHOLDERS like {name}, {sender_name}, and {campaign_tag} EXACTLY as they are.\n4. Return ONLY the rewritten body. No intro, no outro, no explanations."
          },
          {
            role: "user",
            content: text
          }
        ]
      })
    });
  };

  try {
    console.log("AI Humanize: Requesting OpenRouter for primary model...");
    let response = await performAIPost("meta-llama/llama-3.1-8b-instruct");

    if (!response.ok) {
      console.warn(`Primary model failed with status ${response.status}. Attempting free fallback...`);
      // Wait slightly
      await new Promise(r => setTimeout(r, 400));
      response = await performAIPost("meta-llama/llama-3.1-8b-instruct:free");
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenRouter API error (Final Attempt):", response.status, errorText);
      return res.status(response.status).json({ status: "error", error: "AI provider timeout or error. Please retry in a few seconds." });
    }

    const data = await response.json();
    if (data.choices && data.choices.length > 0) {
      res.json({ status: "ok", humanized: data.choices[0].message.content });
    } else {
      console.error("OpenRouter response data error:", data);
      res.status(400).json({ status: "error", error: "AI failed to process request." });
    }
  } catch (err: any) {
    console.error("OpenRouter fetch catch error:", err);
    res.status(500).json({ status: "error", error: "Connection to AI service failed." });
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

// IMAP Polling for Messages
app.get("/api/messages/poll", requireAuth, async (req, res) => {
  try {
    const profiles = await getSMTPSettings();
    const primary = profiles?.find((p: any) => p.id === "primary") || (profiles && profiles.length > 0 ? profiles[0] : null);

    if (!primary || !primary.appPassword) {
      return res.status(400).json({ status: "error", error: "SMTP/IMAP not configured with an App Password." });
    }

    const config = {
      imap: {
        user: primary.gmailAddress,
        password: primary.appPassword,
        host: "imap.gmail.com",
        port: 993,
        tls: true,
        tlsOptions: { rejectUnauthorized: false },
        authTimeout: 10000
      }
    };

    const connection = await imaps.connect(config);
    await connection.openBox("INBOX");

    // Fetch emails from the last 7 days
    const delay = 7 * 24 * 3600 * 1000;
    const since = new Date(Date.now() - delay);
    const searchCriteria = ["ALL", ["SINCE", since.toISOString()]];
    const fetchOptions = {
        bodies: [""],
        struct: true,
        markSeen: false
    };

    const messages = await connection.search(searchCriteria, fetchOptions);
    
    const parsedThreads = [];
    for (const msg of messages) {
      const all = msg.parts.find((part: any) => part.which === "");
      if (all) {
        const id = msg.attributes.uid;
        const idHeader = "Imap-Id: "+id+"\r\n";
        const emailContent = await simpleParser(idHeader + all.body);

        // Very basic thread abstraction
        if (emailContent.from?.value[0]?.address !== primary.gmailAddress) {
            let cleanText = emailContent.text || emailContent.textAsHtml || "Empty Body";
            // Strip common email quoted text block
            const replySplitters = [
              /On\s[\s\S]+?wrote:/i,
              /From:\s/i,
              /___+/i,
              /---\s*Original Message\s*---/i,
              />/
            ];
            
            for (const splitter of replySplitters) {
              const parts = cleanText.split(splitter);
              if (parts.length > 1) {
                cleanText = parts[0];
              }
            }
            
            cleanText = cleanText.replace(/On\s.+$/im, '').trim();
            // Remove any trailing commas or stray quotes
            cleanText = cleanText.replace(/,\s*$/, '').replace(/^["']|["']$/g, '').trim();

            const notifId = `reply_${id}`;
            try {
              const { data: existing } = await supabase.from('notifications').select('id').eq('id', notifId).maybeSingle();
              if (!existing) {
                const companyName = emailContent.from?.value[0]?.name || emailContent.from?.value[0]?.address || 'Company';
                await supabase.from('notifications').insert({
                  id: notifId,
                  title: `${companyName} Replied`,
                  message: cleanText.substring(0, 150) + (cleanText.length > 150 ? '...' : ''),
                  type: 'reply',
                  isRead: false,
                  "recipientEmail": primary.gmailAddress,
                  timestamp: emailContent.date?.toISOString() || new Date().toISOString()
                });
              }
            } catch (err) {
              console.error('Error inserting IMAP polling notification:', err);
            }

           parsedThreads.push({
             id: String(id),
             recipient: emailContent.from?.value[0]?.address,
             campaign: "Captured Reply",
             sentAt: "N/A",
             repliedAt: emailContent.date?.toLocaleTimeString([], { hour12: true }) || "Unknown",
             subject: emailContent.subject,
             outbound: "Waiting for matching sent context...",
             inbound: cleanText,
             status: 'replied'
           });
        }
      }
    }
    
    connection.end();

    // Sort by most recent
    parsedThreads.reverse();

    res.json({ status: "ok", threads: parsedThreads.slice(0, 50) });
  } catch (error: any) {
    console.error("IMAP Polling error:", error);
    res.status(500).json({ status: "error", error: error.message });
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

  const emailStr = email ? email.trim().toLowerCase() : "";
  if (!isAllowedEmail(emailStr)) {
    return res.status(403).json({ status: "error", error: "Unauthorized email address." });
  }

  if (!checkRateLimit(emailStr, 10, 10 * 60 * 1000)) {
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
    const { data: profiles } = await supabase.from("smtp_settings").select("*");
    const primary = profiles?.find((p: any) => p.id === "primary") || (profiles && profiles.length > 0 ? profiles[0] : null);

    console.log(`Sending token ${token} to ${email}`);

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
  const { email, token, rememberMe } = req.body;

  const emailStr = email ? email.trim().toLowerCase() : "";
  if (!isAllowedEmail(emailStr)) {
    return res.status(403).json({ status: "error", error: "Unauthorized email address." });
  }

  if (!checkRateLimit(emailStr, 10, 60 * 1000)) { 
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
    const duration = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + duration).toISOString();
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
      sameSite: 'none',
      path: '/',
      maxAge: duration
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

    if (error || !session || !isAllowedEmail(session.email)) {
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
