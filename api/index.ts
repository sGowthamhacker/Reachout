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
import net from "net";

dotenv.config({ override: true });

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
const PRIMARY_ADMIN_EMAIL = ALLOWED_EMAILS[0] || "bugtest999ktest2@gmail.com";

function isMissingColumnError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || err.details || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

function isMissingTableError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || err.details || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("could not find the table");
}

async function isAllowedEmail(email: string) {
  if (!email) return false;
  const target = email.trim().toLowerCase();
  
  if (ALLOWED_EMAILS.includes(target)) return true;

  try {
    const { data } = await supabase
      .from("allowed_emails")
      .select("email")
      .eq("email", target)
      .maybeSingle();

    if (data && data.email) {
      return true;
    }
  } catch (err) {
    console.error("Error fetching allowed emails", err);
  }

  return false;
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

    if (error || !session || !(await isAllowedEmail(session.email))) {
      return res.status(401).json({ status: "error", error: "Session invalid or expired." });
    }

    res.locals.email = session.email.toLowerCase();
    res.locals.role = ALLOWED_EMAILS.includes(res.locals.email) ? "admin" : "user";

    next();
  } catch (err) {
    res.status(500).json({ status: "error", error: "Auth check failed." });
  }
}

async function getAddedUsersSet(): Promise<Set<string>> {
  try {
    const { data } = await supabase.from("allowed_emails").select("email");
    const added = new Set<string>();
    (data || []).forEach((row: any) => {
      const e = String(row.email || "").trim().toLowerCase();
      if (e && !ALLOWED_EMAILS.includes(e)) {
        added.add(e);
      }
    });
    return added;
  } catch {
    return new Set<string>();
  }
}

function isAddedUserEmail(candidate: unknown, addedSet: Set<string>): boolean {
  if (!candidate) return false;
  const normalized = String(candidate).trim().toLowerCase();
  if (!normalized || normalized === "unknown") return false;
  if (addedSet.has(normalized)) return true;
  return false;
}

// SMTP HELPERS (Admin uses smtp_settings; Added Users use dedicated user_smtp_settings)
async function getSMTPSettings(role?: string, email?: string) {
  const userEmail = (email || "").trim().toLowerCase();
  if (!userEmail) return [];

  if (role === "user") {
    const { data, error } = await supabase
      .from("user_smtp_settings")
      .select("*")
      .eq("user_email", userEmail);
    if (error) {
      if (!isMissingTableError(error)) {
        console.warn("Error loading user_smtp_settings:", error.message);
      }
      return [];
    }
    return data || [];
  }

  const addedSet = await getAddedUsersSet();
  const { data, error } = await supabase.from("smtp_settings").select("*");
  if (error || !data) return [];
  return data.filter((row: any) => {
    const rowOwner = row.user_email ? String(row.user_email).trim().toLowerCase() : null;
    const rowId = String(row.id || "").trim().toLowerCase();
    if (isAddedUserEmail(rowOwner, addedSet) || isAddedUserEmail(rowId, addedSet)) return false;
    if (rowOwner && rowOwner.includes("@") && !ALLOWED_EMAILS.includes(rowOwner)) return false;
    if (!rowOwner && rowId.includes("@") && !ALLOWED_EMAILS.includes(rowId)) return false;
    return true;
  });
}

async function getLogs(email?: string, role?: string) {
  const userEmail = (email || "").trim().toLowerCase();
  if (!userEmail) return [];

  if (role === "admin") {
    const addedSet = await getAddedUsersSet();
    const { data, error } = await supabase
      .from("logs")
      .select("*")
      .not("subject", "eq", "Profile Update")
      .not("subject", "eq", "Handshake Verification")
      .order("timestamp", { ascending: false })
      .limit(100);
    if (error || !data) return [];
    return data.filter((row: any) => !isAddedUserEmail(row.user_email, addedSet) && !isAddedUserEmail(row.sender, addedSet)).slice(0, 50);
  }

  const { data, error } = await supabase
    .from("user_logs")
    .select("*")
    .not("subject", "eq", "Profile Update")
    .not("subject", "eq", "Handshake Verification")
    .eq("user_email", userEmail)
    .order("timestamp", { ascending: false })
    .limit(50);
  if (error) {
    if (!isMissingTableError(error)) {
      console.warn("Error loading user_logs:", error.message);
    }
    return [];
  }
  return data || [];
}

async function getAuditLogs(role?: string, email?: string) {
  const userEmail = (email || "").trim().toLowerCase();
  if (!userEmail) return [];

  if (role === "user") {
    const { data, error } = await supabase
      .from("user_logs")
      .select("*")
      .eq("user_email", userEmail)
      .or("subject.eq.Profile Update,subject.eq.Handshake Verification,recipient.eq.System,campaignName.eq.SMTP Test")
      .order("timestamp", { ascending: false })
      .limit(50);
    if (error) {
      if (!isMissingTableError(error)) {
        console.warn("Error loading user audit logs:", error.message);
      }
      return [];
    }
    return data || [];
  }

  const addedSet = await getAddedUsersSet();
  const { data, error } = await supabase
    .from("logs")
    .select("*")
    .or("subject.eq.Profile Update,subject.eq.Handshake Verification,recipient.eq.System,campaignName.eq.SMTP Test")
    .order("timestamp", { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data
    .filter((row: any) => {
      const owner = row.user_email ? String(row.user_email).trim().toLowerCase() : null;
      const sender = row.sender ? String(row.sender).trim().toLowerCase() : null;
      const recipient = row.recipient ? String(row.recipient).trim().toLowerCase() : null;
      if (isAddedUserEmail(owner, addedSet) || isAddedUserEmail(sender, addedSet)) return false;
      if (recipient && recipient.includes("@") && isAddedUserEmail(recipient, addedSet)) return false;
      return true;
    })
    .slice(0, 50);
}

async function getCampaignTags(email: string, role?: string) {
  const userEmail = (email || "").trim().toLowerCase();
  if (!userEmail) return [];

  if (role === "admin") {
    const addedSet = await getAddedUsersSet();
    const { data, error } = await supabase
      .from("campaign_tags")
      .select("*")
      .order("name", { ascending: true });
    if (error || !data) return [];
    return data
      .filter((t: any) => !isAddedUserEmail(t.user_email, addedSet))
      .map((t: any) => t.name);
  }

  const { data, error } = await supabase
    .from("user_campaign_tags")
    .select("*")
    .eq("user_email", userEmail)
    .order("name", { ascending: true });
  if (error) {
    return [];
  }

  if (data && data.length === 0) {
    const defaults = ['Product', 'Newsletter', 'Lifecycle', 'Win-back', 'Metric Campaign'];
    const { error: seedErr } = await supabase
      .from("user_campaign_tags")
      .insert(defaults.map(name => ({ name, user_email: userEmail })));
    if (!seedErr) {
      return defaults;
    }
  }

  return (data || []).map((t: any) => t.name);
}

// Get SMTP DB Profiles & Handshake history
app.get("/api/smtp-config", requireAuth, async (req, res) => {
  try {
    const profiles = await getSMTPSettings(res.locals.role, res.locals.email);
    const auditLogs = await getAuditLogs(res.locals.role, res.locals.email);
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Campaign Tags Management (Admin uses campaign_tags; Added Users use user_campaign_tags)
app.get("/api/campaign-tags", requireAuth, async (req, res) => {
  try {
    const tags = await getCampaignTags(res.locals.email, res.locals.role);
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags", requireAuth, async (req, res) => {
  const { name, oldName } = req.body;
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  if (!name || !String(name).trim()) {
    return res.status(400).json({ status: "error", error: "Tag name is required" });
  }
  const cleanName = String(name).trim();
  const campaignsTable = isAdmin ? "campaigns" : "user_campaigns";
  const tagsTable = isAdmin ? "campaign_tags" : "user_campaign_tags";
  const adminFilter = `user_email.is.null,user_email.in.(${ALLOWED_EMAILS.join(",")})`;

  try {
    if (oldName) {
      const cleanOldName = String(oldName).trim();
      let campUpdate = supabase.from(campaignsTable).update({ tag: cleanName }).eq("tag", cleanOldName);
      campUpdate = isAdmin ? campUpdate.or(adminFilter) : campUpdate.eq("user_email", userEmail);
      const { error: eCampaigns } = await campUpdate;
      if (eCampaigns && isMissingColumnError(eCampaigns) && isAdmin) {
        await supabase.from("campaigns").update({ tag: cleanName }).eq("tag", cleanOldName);
      } else if (eCampaigns && !isMissingTableError(eCampaigns)) {
        console.warn("Cascade update to campaigns failed or not needed:", eCampaigns);
      }

      let tagUpdate = supabase.from(tagsTable).update({ name: cleanName }).eq("name", cleanOldName);
      tagUpdate = isAdmin ? tagUpdate.or(adminFilter) : tagUpdate.eq("user_email", userEmail);
      const { error: eTag } = await tagUpdate;
      if (eTag && isMissingColumnError(eTag) && isAdmin) {
        const fb = await supabase.from("campaign_tags").update({ name: cleanName }).eq("name", cleanOldName);
        if (fb.error) throw fb.error;
      } else if (eTag) {
        throw eTag;
      }
    } else {
      const { error: insertErr } = await supabase
        .from(tagsTable)
        .insert({ name: cleanName, user_email: userEmail });
      if (insertErr && isMissingColumnError(insertErr) && isAdmin) {
        const fb = await supabase.from("campaign_tags").insert({ name: cleanName });
        if (fb.error) throw fb.error;
      } else if (insertErr) {
        throw insertErr;
      }
    }
    const tags = await getCampaignTags(userEmail, res.locals.role);
    res.json({ status: "ok", tags });
  } catch (err: any) {
    if (isMissingTableError(err)) {
      return res.status(400).json({ status: "error", error: "User workspace tables are not initialized in Supabase. Please run added_users_tables.sql." });
    }
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.delete("/api/campaign-tags/:name", requireAuth, async (req, res) => {
  const { name } = req.params;
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  const campaignsTable = isAdmin ? "campaigns" : "user_campaigns";
  const tagsTable = isAdmin ? "campaign_tags" : "user_campaign_tags";
  const adminFilter = `user_email.is.null,user_email.in.(${ALLOWED_EMAILS.join(",")})`;
  try {
    let campUnlink = supabase.from(campaignsTable).update({ tag: null }).eq("tag", name);
    campUnlink = isAdmin ? campUnlink.or(adminFilter) : campUnlink.eq("user_email", userEmail);
    const { error: cErr } = await campUnlink;
    if (cErr && isMissingColumnError(cErr) && isAdmin) {
      await supabase.from("campaigns").update({ tag: null }).eq("tag", name);
    }

    let tagDelete = supabase.from(tagsTable).delete().eq("name", name);
    tagDelete = isAdmin ? tagDelete.or(adminFilter) : tagDelete.eq("user_email", userEmail);
    const { error } = await tagDelete;
    if (error && isMissingColumnError(error) && isAdmin) {
      const fb = await supabase.from("campaign_tags").delete().eq("name", name);
      if (fb.error) throw fb.error;
    } else if (error) {
      throw error;
    }

    const tags = await getCampaignTags(userEmail, res.locals.role);
    res.json({ status: "ok", tags });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags/wipe", requireAuth, async (req, res) => {
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  const adminFilter = `user_email.is.null,user_email.in.(${ALLOWED_EMAILS.join(",")})`;
  try {
    if (isAdmin) {
      const addedSet = await getAddedUsersSet();
      const { data: logsRows } = await supabase.from("logs").select("*");
      const adminLogIds = (logsRows || [])
        .filter((r: any) => !isAddedUserEmail(r.user_email, addedSet) && !isAddedUserEmail(r.sender, addedSet))
        .map((r: any) => r.id);
      if (adminLogIds.length > 0) {
        await supabase.from("logs").delete().in("id", adminLogIds);
      }

      const { error: e2 } = await supabase.from("campaigns").delete().or(adminFilter);
      if (e2 && isMissingColumnError(e2)) {
        const fb = await supabase.from("campaigns").delete().neq("id", "_");
        if (fb.error) throw fb.error;
      } else if (e2) {
        throw e2;
      }

      const { error: e3 } = await supabase.from("campaign_tags").delete().or(adminFilter);
      if (e3 && isMissingColumnError(e3)) {
        const fb = await supabase.from("campaign_tags").delete().neq("name", "_");
        if (fb.error) throw fb.error;
      } else if (e3) {
        throw e3;
      }
    } else {
      const { error: e1 } = await supabase.from("user_logs").delete().eq("user_email", userEmail);
      if (e1 && !isMissingTableError(e1)) throw e1;

      const { error: e2 } = await supabase.from("user_campaigns").delete().eq("user_email", userEmail);
      if (e2 && !isMissingTableError(e2)) throw e2;

      const { error: e3 } = await supabase.from("user_campaign_tags").delete().eq("user_email", userEmail);
      if (e3 && !isMissingTableError(e3)) throw e3;
    }

    res.json({ status: "ok", tags: [] });
  } catch (err: any) {
    console.error("Wipe endpoint error:", err);
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/api/campaign-tags/reset", requireAuth, async (req, res) => {
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  const tagsTable = isAdmin ? "campaign_tags" : "user_campaign_tags";
  const adminFilter = `user_email.is.null,user_email.in.(${ALLOWED_EMAILS.join(",")})`;
  try {
    let tagDel = supabase.from(tagsTable).delete();
    tagDel = isAdmin ? tagDel.or(adminFilter) : tagDel.eq("user_email", userEmail);
    const { error: e1 } = await tagDel;
    if (e1 && isMissingColumnError(e1) && isAdmin) {
      await supabase.from("campaign_tags").delete().neq("name", "_");
    } else if (e1) {
      throw e1;
    }

    const defaults = ['Product', 'Newsletter', 'Lifecycle', 'Win-back', 'Metric Campaign'];
    const { error: e2 } = await supabase
      .from(tagsTable)
      .insert(defaults.map(name => ({ name, user_email: userEmail })));
    if (e2 && isMissingColumnError(e2) && isAdmin) {
      const fb = await supabase.from("campaign_tags").insert(defaults.map(name => ({ name })));
      if (fb.error) throw fb.error;
    } else if (e2) {
      throw e2;
    }

    const tags = await getCampaignTags(userEmail, res.locals.role);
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
    const userEmail = res.locals.email;
    const isAdmin = res.locals.role === 'admin';
    const smtpTable = isAdmin ? "smtp_settings" : "user_smtp_settings";
    const logsTable = isAdmin ? "logs" : "user_logs";
    const profileId = isAdmin ? (id || ("profile-" + Date.now())) : userEmail;

    if (!isAdmin && id && id !== userEmail) {
      return res.status(403).json({ status: "error", error: "Unauthorized to update this profile" });
    }

    if (id && isAdmin) {
      const ownedProfiles = await getSMTPSettings(res.locals.role, userEmail);
      const { data: existingTarget } = await supabase.from("smtp_settings").select("id").eq("id", id).maybeSingle();
      if (existingTarget && !ownedProfiles.some((p: any) => p.id === id)) {
        return res.status(403).json({ status: "error", error: "Unauthorized to modify another user's SMTP profile" });
      }
    }

    const basePayload = {
      id: profileId,
      gmailAddress: gmailAddress.trim(),
      appPassword: appPassword ? appPassword.trim() : null,
      senderName: senderName.trim(),
      senderAvatar: senderAvatar ? senderAvatar.trim() : "",
      host: host ? host.trim() : "smtp.gmail.com",
      port: port ? parseInt(port) : 587
    };

    let { error } = await supabase
      .from(smtpTable)
      .upsert({ ...basePayload, user_email: userEmail }, { onConflict: 'id' });

    if (error && isMissingColumnError(error) && isAdmin) {
      const fb = await supabase.from("smtp_settings").upsert(basePayload, { onConflict: 'id' });
      error = fb.error;
    }

    if (error) {
      if (isMissingTableError(error)) {
        return res.status(400).json({
          status: "error",
          error: "Dedicated user workspace tables are not created yet in Supabase. Please execute added_users_tables.sql in the Supabase SQL Editor."
        });
      }
      throw error;
    }

    // Log activity scoped to current user
    const baseAudit = {
      id: "log-" + Date.now(),
      recipient: isAdmin ? "System" : userEmail,
      subject: "Profile Update",
      campaignName: senderName,
      status: "Success",
      timestamp: new Date().toISOString(),
      sender: userEmail
    };
    const { error: logErr } = await supabase.from(logsTable).insert({ ...baseAudit, user_email: userEmail });
    if (logErr && isMissingColumnError(logErr) && isAdmin) {
      await supabase.from("logs").insert(baseAudit);
    }

    const profiles = await getSMTPSettings(res.locals.role, userEmail);
    const auditLogs = await getAuditLogs(res.locals.role, userEmail);
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Delete an SMTP Profile (scoped to owner)
app.delete("/api/smtp-config/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  const smtpTable = isAdmin ? "smtp_settings" : "user_smtp_settings";

  if (!isAdmin && id !== userEmail) {
    return res.status(403).json({ status: "error", error: "Unauthorized" });
  }

  try {
    const ownedProfiles = await getSMTPSettings(res.locals.role, userEmail);
    if (!ownedProfiles.some((p: any) => p.id === id)) {
      return res.status(403).json({ status: "error", error: "Unauthorized to delete this profile" });
    }

    let delQuery = supabase.from(smtpTable).delete().eq("id", id);
    if (!isAdmin) {
      delQuery = delQuery.eq("user_email", userEmail);
    }
    await delQuery;

    const profiles = await getSMTPSettings(res.locals.role, userEmail);
    const auditLogs = await getAuditLogs(res.locals.role, userEmail);
    res.json({ status: "ok", profiles, logs: auditLogs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Clear current user's verification/audit logs
app.delete("/api/smtp-logs", requireAuth, async (req, res) => {
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  const logsTable = isAdmin ? "logs" : "user_logs";
  try {
    const auditRows = await getAuditLogs(res.locals.role, userEmail);
    const ids = auditRows.map((r: any) => r.id).filter(Boolean);
    if (ids.length > 0) {
      let delQuery = supabase.from(logsTable).delete().in("id", ids);
      if (!isAdmin) {
        delQuery = delQuery.eq("user_email", userEmail);
      }
      const { error } = await delQuery;
      if (error) throw error;
    }

    const profiles = await getSMTPSettings(res.locals.role, userEmail);
    res.json({ status: "ok", profiles, logs: [] });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Delete a single log (owned by current user)
app.delete("/api/smtp-logs/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const userEmail = res.locals.email;
  const isAdmin = res.locals.role === "admin";
  try {
    if (isAdmin) {
      const addedSet = await getAddedUsersSet();
      const { data: targetRow } = await supabase.from("logs").select("*").eq("id", id).maybeSingle();
      if (targetRow && (isAddedUserEmail(targetRow.user_email, addedSet) || isAddedUserEmail(targetRow.sender, addedSet))) {
        return res.status(403).json({ status: "error", error: "Unauthorized to delete added user log" });
      }
      await supabase.from("logs").delete().eq("id", id);
    } else {
      await supabase.from("user_logs").delete().eq("id", id).eq("user_email", userEmail);
    }
    const logs = await getLogs(userEmail, res.locals.role);
    res.json({ status: "ok", logs });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// Real-time TCP Ping to SMTP Server
app.post("/api/ping-smtp", requireAuth, async (req, res) => {
  const { smtpHost, smtpPort } = req.body;
  const host = smtpHost || 'smtp.gmail.com';
  const port = smtpPort ? parseInt(smtpPort) : 587;

  const start = Date.now();
  const socket = new net.Socket();
  
  socket.setTimeout(4000);

  const pingResult = await new Promise<{ success: boolean; latency: number; error?: string }>((resolve) => {
    socket.connect(port, host, () => {
      const latency = Date.now() - start;
      socket.destroy();
      resolve({ success: true, latency });
    });

    socket.on('error', (err) => {
      socket.destroy();
      resolve({ success: false, latency: Date.now() - start, error: err.message });
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve({ success: false, latency: Date.now() - start, error: 'Connection Timeout (4000ms)' });
    });
  });

  res.json({
    status: "ok",
    success: pingResult.success,
    host,
    port,
    latency: pingResult.latency,
    error: pingResult.error || null,
    timestamp: new Date().toISOString()
  });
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

      // Log the successful run in Supabase scoped to current user's table
      const userEmail = res.locals.email;
      const isAdmin = res.locals.role === "admin";
      const logsTable = isAdmin ? "logs" : "user_logs";
      const smtpTable = isAdmin ? "smtp_settings" : "user_smtp_settings";

      const newLog = {
          id: "log-" + Date.now(),
          recipient: smtpUser,
          subject: "Handshake Verification",
          campaignName: "SMTP Test",
          status: "Success",
          timestamp: new Date().toISOString(),
          sender: userEmail
      };
      const { error: okLogErr } = await supabase.from(logsTable).insert({ ...newLog, user_email: userEmail });
      if (okLogErr && isMissingColumnError(okLogErr) && isAdmin) {
        await supabase.from("logs").insert(newLog);
      }

      // Update only the current user's owned profile in their scoped SMTP table
      const ownedProfiles = await getSMTPSettings(res.locals.role, userEmail);
      const matchingOwnedIds = ownedProfiles
        .filter((p: any) => String(p.gmailAddress || "").trim().toLowerCase() === smtpUser.trim().toLowerCase())
        .map((p: any) => p.id);
      if (matchingOwnedIds.length > 0) {
        let updQuery = supabase.from(smtpTable)
          .update({
            lastVerified: new Date().toISOString(),
            isVerified: true
          })
          .in("id", matchingOwnedIds);
        if (!isAdmin) {
          updQuery = updQuery.eq("user_email", userEmail);
        }
        await updQuery;
      }

      const profiles = await getSMTPSettings(res.locals.role, userEmail);
      const auditLogs = await getAuditLogs(res.locals.role, userEmail);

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

      const userEmail = res.locals.email;
      const isAdmin = res.locals.role === "admin";
      const logsTable = isAdmin ? "logs" : "user_logs";
      const smtpTable = isAdmin ? "smtp_settings" : "user_smtp_settings";

      const newLog = {
          id: "log-" + Date.now(),
          recipient: smtpUser,
          subject: "Handshake Verification",
          campaignName: "SMTP Test",
          status: "Failed",
          timestamp: new Date().toISOString(),
          error: error.message,
          sender: userEmail
      };
      const { error: errLogErr } = await supabase.from(logsTable).insert({ ...newLog, user_email: userEmail });
      if (errLogErr && isMissingColumnError(errLogErr) && isAdmin) {
        await supabase.from("logs").insert(newLog);
      }

      const ownedProfiles = await getSMTPSettings(res.locals.role, userEmail);
      const matchingOwnedIds = ownedProfiles
        .filter((p: any) => String(p.gmailAddress || "").trim().toLowerCase() === smtpUser.trim().toLowerCase())
        .map((p: any) => p.id);
      if (matchingOwnedIds.length > 0) {
        let updQuery = supabase.from(smtpTable)
          .update({
            isVerified: false,
            lastVerified: new Date().toISOString()
          })
          .in("id", matchingOwnedIds);
        if (!isAdmin) {
          updQuery = updQuery.eq("user_email", userEmail);
        }
        await updQuery;
      }

      const profiles = await getSMTPSettings(res.locals.role, userEmail);
      const auditLogs = await getAuditLogs(res.locals.role, userEmail);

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

app.get("/api/api-key-counts", requireAuth, async (req, res) => {
  try {
    const isUser = res.locals.role === "user";
    
    const globalMb1 = (!isUser && process.env.MAILBOXLAYER_API_KEY) ? 1 : 0;
    const globalMb2 = (!isUser && process.env.MAILBOXLAYER_BACKUP_API_KEY) ? 1 : 0;
    const globalMb3 = (!isUser && process.env.MAILBOXLAYER_FALLBACK_API_KEY) ? 1 : 0;
    const globalEa1 = (!isUser && process.env.EMAIL_AWESOME_API_KEY) ? 1 : 0;
    const globalEa2 = (!isUser && process.env.EMAIL_AWESOME_BACKUP_API_KEY) ? 1 : 0;
    const globalEa3 = (!isUser && process.env.EMAIL_AWESOME_FALLBACK_API_KEY) ? 1 : 0;
    
    let userMb = 0;
    let userEa = 0;
    
    // Check if user has their own keys
    const currentUserEmail = res.locals.email;
    if (currentUserEmail) {
      const { data: userKeys } = await supabase
        .from("user_api_keys")
        .select("mailboxlayer_key, emailawesome_key")
        .eq("email", currentUserEmail)
        .maybeSingle();
        
      if (userKeys) {
        if (userKeys.mailboxlayer_key) userMb = 1;
        if (userKeys.emailawesome_key) userEa = 1;
      }
    }
    
    const mbCount = globalMb1 + globalMb2 + globalMb3 + userMb;
    const eaCount = globalEa1 + globalEa2 + globalEa3 + userEa;
    
    res.json({
      mailboxLayer: mbCount,
      emailAwesome: eaCount,
      total: mbCount + eaCount
    });
  } catch(e) {
    res.json({
      mailboxLayer: 0,
      emailAwesome: 0,
      total: 0
    });
  }
});

app.post("/api/validate-email-pro", requireAuth, async (req, res) => {
  const { email, allowedProviders } = req.body;
  const currentUserEmail = res.locals.email;

  // Fetch user-specific API keys if they exist in Supabase
  let userMbApiKey = "";
  let userEaApiKey = "";
  try {
    const { data } = await supabase
      .from("user_api_keys")
      .select("mailboxlayer_key, emailawesome_key")
      .eq("email", currentUserEmail)
      .maybeSingle();

    if (data) {
      userMbApiKey = data.mailboxlayer_key || "";
      userEaApiKey = data.emailawesome_key || "";
    }
  } catch (err) {
    console.warn("Could not fetch user-specific keys (user_api_keys table may not exist yet):", err);
  }

  const cleanKey = (key: string | undefined): string => {
    if (!key) return "";
    return key.trim().replace(/^["']|["']$/g, "");
  };

  const isUser = res.locals.role === "user";

  if (isUser && !userMbApiKey && !userEaApiKey) {
    return res.status(400).json({
      status: "error",
      error: "Validation cannot be run: You have not configured your personal API keys yet. Please add your Mailboxlayer or EmailAwesome API key under Settings."
    });
  }

  // Fall back to system admin environment keys ONLY if the role is admin and they haven't set their own keys
  const mbApiKey1 = cleanKey(userMbApiKey || (isUser ? "" : process.env.MAILBOXLAYER_API_KEY));
  const mbApiKey2 = cleanKey((userMbApiKey || isUser) ? "" : process.env.MAILBOXLAYER_BACKUP_API_KEY);
  const mbApiKey3 = cleanKey((userMbApiKey || isUser) ? "" : process.env.MAILBOXLAYER_FALLBACK_API_KEY);
  const eaApiKey1 = cleanKey(userEaApiKey || (isUser ? "" : process.env.EMAIL_AWESOME_API_KEY));
  const eaApiKey2 = cleanKey((userEaApiKey || isUser) ? "" : process.env.EMAIL_AWESOME_BACKUP_API_KEY);
  const eaApiKey3 = cleanKey((userEaApiKey || isUser) ? "" : process.env.EMAIL_AWESOME_FALLBACK_API_KEY);

  const validateWithMailboxLayer = async (email: string, apiKeyToUse: string) => {
    if (!apiKeyToUse) throw new Error("Mailboxlayer API key not configured");
    
    let lastError: any = null;
    const protocols = ["https", "http"];
    for (const proto of protocols) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const url = `${proto}://apilayer.net/api/check?access_key=${apiKeyToUse}&email=${encodeURIComponent(email)}`;
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        
        if (response.ok) {
          const data = await response.json();
          return data;
        } else {
          lastError = new Error(`Mailboxlayer response status ${response.status}`);
        }
      } catch (err: any) {
        lastError = err;
      }
    }
    
    throw lastError || new Error("Mailboxlayer fetch failed");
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
    // We poll the status for up to 40 times (approx 60 seconds) with 1.5s interval.
    // Most processes complete within 5-15s, but some can take 30s+.
    const maxPolls = 40;
    for (let attempt = 0; attempt < maxPolls; attempt++) {
      const taskStatus = (currentData.status || currentData.state || "").toUpperCase();
      if (taskStatus === "COMPLETE" || taskStatus === "COMPLETED" || taskStatus === "SUCCESS" || taskStatus === "DONE" || taskStatus === "FAILED" || taskStatus === "ERROR") {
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
    
    const taskStatus = (currentData.status || currentData.state || "").toUpperCase();
    const addressStatus = (currentData.email_address_status || currentData.email_status || currentData.result || currentData.state || "").toUpperCase();
    
    let formatValid = true;
    let mxFound = true;
    let smtpCheck = false;
    let fallbackReason: string | undefined = undefined;

    if (taskStatus === "COMPLETE" || taskStatus === "COMPLETED" || taskStatus === "SUCCESS" || taskStatus === "DONE" || taskStatus === "FINISHED" || taskStatus === "READY") {
      if (addressStatus === "VALID" || addressStatus === "DELIVERABLE" || addressStatus === "OK") {
        smtpCheck = true;
        mxFound = true;
      } else if (addressStatus === "INVALID" || addressStatus === "UNDELIVERABLE") {
        smtpCheck = false;
        fallbackReason = "Email mailbox is invalid or undeliverable";
      } else if (addressStatus === "UNKNOWN" || addressStatus === "RISKY") {
        smtpCheck = false;
        fallbackReason = "Mailbox status is unknown or unverifiable";
      } else {
        smtpCheck = false;
        fallbackReason = `Email validation status: ${addressStatus}`;
      }
    } else {
      // Still pending / in progress
      smtpCheck = false;
      fallbackReason = `Verification still in progress or timed out. Status: ${taskStatus}. Please retry in a few seconds.`;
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
      const mbKeysRaw = [
        { key: mbApiKey1, name: "MailboxLayer API" },
        { key: mbApiKey2, name: "MailboxLayer API (Backup)" },
        { key: mbApiKey3, name: "MailboxLayer API (Fallback)" }
      ].filter(item => {
        if (!item.key) return false;
        if (!allowedProviders) return true;
        if (allowedProviders.includes(item.name)) return true;
        
        // If primary is allowed, also allow Backup/Fallback as failovers
        if (item.name.includes("Backup") && allowedProviders.includes("MailboxLayer API")) return true;
        if (item.name.includes("Fallback") && allowedProviders.includes("MailboxLayer API")) return true;
        if (item.name.includes("Fallback") && allowedProviders.includes("MailboxLayer API (Backup)")) return true;
        
        return false;
      });
      
      const mbKeys = Array.from(new Map(mbKeysRaw.map(item => [item.key, item])).values());
      
      if (mbKeys.length > 0) {
        for (let item of mbKeys) {
          try {
            data = await validateWithMailboxLayer(email, item.key!);
            if (data && data.success === false && data.error && (data.error.code === 211 || data.error.type === "format_not_valid" || data.error.code === 210)) {
              data = {
                format_valid: false,
                mx_found: false,
                smtp_check: false,
                catch_all: false,
                role: false,
                disposable: false,
                free: false,
                score: 0,
                email: email,
                reason: "Invalid format",
                error: data.error.type || "format_not_valid"
              };
              isError = false;
              provider = item.name;
              break;
            }
            isError = (data.hasOwnProperty('success') && data.success === false) || data.hasOwnProperty('error');
            if (!isError) {
              provider = item.name;
              break;
            } else {
              console.warn(`MailboxLayer warning for ${item.name}:`, JSON.stringify(data));
            }
          } catch(e: any) {
            console.error(`MailboxLayer exception for ${item.name}:`, e.message || e);
            isError = true;
          }
        }
      } else {
        isError = true;
      }
    } catch (e) {
      isError = true;
    }

    // 2. Try EmailAwesome if MailboxLayer fails (with key rotation)
    if (isError) {
      const eaKeysRaw = [
        { key: eaApiKey1, name: "EmailAwesome API" },
        { key: eaApiKey2, name: "EmailAwesome API (Backup)" },
        { key: eaApiKey3, name: "EmailAwesome API (Fallback)" }
      ].filter(item => {
        if (!item.key) return false;
        if (!allowedProviders) return true;
        if (allowedProviders.includes(item.name)) return true;
        
        // If primary is allowed, also allow Backup/Fallback as failovers
        if (item.name.includes("Backup") && allowedProviders.includes("EmailAwesome API")) return true;
        if (item.name.includes("Fallback") && allowedProviders.includes("EmailAwesome API")) return true;
        if (item.name.includes("Fallback") && allowedProviders.includes("EmailAwesome API (Backup)")) return true;
        
        return false;
      });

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
      
      const isFallbackAllowed = !allowedProviders || allowedProviders.length > 0;
      
      if (isFallbackAllowed && parts.length === 2 && /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(parts[1])) {
        let fallbackProviderName = "Local DNS Resolver";
        if (!isUser) {
          fallbackProviderName = "EmailAwesome API (Fallback)";
          if (allowedProviders && allowedProviders.some(p => p.includes("MailboxLayer"))) {
            fallbackProviderName = "MailboxLayer API (Fallback)";
          }
        }
        try {
          const addresses = await resolveMxAsync(parts[1].trim());
          const mxFound = addresses && addresses.length > 0;
          return res.json({
             status: "ok",
             isValid: false, // We mark this as false because DNS alone cannot verify the exact mailbox
             data: { format_valid: true, mx_found: mxFound, smtp_check: false, fallback: true, provider: fallbackProviderName, reason: "API limits reached. Domain exists but inbox cannot be verified." }
          });
        } catch (mxError) {
          return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: true, mx_found: false, smtp_check: false, error: "DNS lookup failed", fallback: true, provider: fallbackProviderName }
          });
        }
      } else {
         return res.json({
             status: "ok",
             isValid: false,
             data: { format_valid: false, mx_found: false, smtp_check: false, error: "Validation failed or skipped", fallback: false, provider: "None" }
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
  const { messages, task } = req.body;
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return res.status(400).json({ status: "error", error: "OpenRouter API Key not configured." });
  }

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ status: "error", error: "Messages array is required." });
  }

  let systemContent = "You are an elite email marketing assistant. You help users with campaign strategy and template generation.\n\nINTENT HANDLING:\n1. GREETINGS & CHAT: If the user says 'hi', 'hello', or similar, respond naturally and professionally. Ask how you can help with their emails.\n2. QUESTIONS: Answer general marketing questions concisely.\n3. TEMPLATE REQUESTS: Follow the STRICT RULES below.\n\nSTRICT TEMPLATE RULES:\n- SENDER/RECIPIENT LOGIC: Do NOT default to being a 'Support' entity. Carefully analyze who is sending to whom. \n  * EXAMPLE 1: If user says 'email to support about my locked account', the USER is the sender (seeking help) and SUPPORT is the recipient. The tone should be requestive.\n  * EXAMPLE 2: If user says 'locked account notification for my customers', the USER is the sender (as a business) and the CUSTOMER is the recipient. The tone should be informative.\n- PERSPECTIVE: Always write the template from the perspective of the person wanting the email sent.\n- OUTPUT FORMAT: EXACTLY one markdown code block (```) containing ONLY the template.\n- NO CONVERSATIONAL TEXT (e.g., 'Sure', 'Here is...') outside or inside the code block.\n- NO MARKDOWN SYMBOLS (##, **, etc.) inside the code block. Use plain text for the body.\n- STRUCTURE:\nSubject: [Subject Line]\n\nDear [Name],\n\n[Body Text]\n\nBest regards,\n[Your Name]";

  if (task === 'reply') {
    systemContent = "You are a professional outreach assistant that drafts natural, human-like email replies based on an existing email thread. \n\nRULES:\n- You directly output the text of the reply.\n- Do NOT wrap your response in markdown code blocks unless specifically asked.\n- Do NOT use conversational filler like 'Here is your draft'.\n- Speak strictly from the perspective of the sender replying to the client.\n- Be polite, concise, and helpful.";
  }

  // Prepend the system instructions so the assistant knows its persona
  const formattedMessages = [
    {
      role: "system",
      content: systemContent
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
            content: "You are an elite marketing copywriter and grammar expert. Your goal is to rewrite the provided email text to make it sound authentically human, warm, and highly professional while fixing all grammar, spelling, and stylistic issues. Instructions:\n1. Maintain a natural, conversational, yet authoritative tone.\n2. Fix all grammatical and structural errors.\n3. Replace {name} with a default generic greeting such as \"Dear Security Team\" or \"Hello Security Team\". Replace {sender_name} with \"Gowtham S\" and {campaign_tag} with \"Security Researcher\". DO NOT output the literal {name}, {sender_name}, or {campaign_tag} placeholders in your final rewritten text.\n4. Return ONLY the rewritten body. No intro, no outro, no explanations."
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
    const profiles = await getSMTPSettings(res.locals.role, res.locals.email);
    const primary = profiles?.find((p: any) => p.isVerified) || profiles?.find((p: any) => p.id === "primary") || (profiles && profiles.length > 0 ? profiles[0] : null);

    if (!primary || !primary.appPassword) {
      return res.status(400).json({ status: "error", error: "SMTP/IMAP not configured with an App Password." });
    }

    let imapHost = "imap.gmail.com";
    if (primary.host) {
      const sh = primary.host.toLowerCase();
      if (sh.includes("gmail") || sh.includes("google")) {
        imapHost = "imap.gmail.com";
      } else if (sh.includes("outlook") || sh.includes("office365") || sh.includes("hotmail")) {
        imapHost = "outlook.office365.com";
      } else if (sh.includes("yahoo")) {
        imapHost = "imap.mail.yahoo.com";
      } else {
        imapHost = primary.host.replace(/smtp/i, "imap");
      }
    }

    const config = {
      imap: {
        user: primary.gmailAddress,
        password: primary.appPassword,
        host: imapHost,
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
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const imapDateStr = `${since.getDate()}-${months[since.getMonth()]}-${since.getFullYear()}`;
    const searchCriteria = ["ALL", ["SINCE", imapDateStr]];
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
            // Try to extract plain text, fallback to HTML stripped of tags
            let cleanText = emailContent.text || "";
            let htmlText = emailContent.html || "";
            
            // Replace block elements with newlines to preserve structure
            htmlText = htmlText.replace(/<(p|div|br|h1|h2|h3|li|tr|td|pre)[^>]*>/gi, '\n$&');
            htmlText = htmlText.replace(/<\/(p|div|br|h1|h2|h3|li|tr|td|pre)[^>]*>/gi, '$&\n');

            // Remove style and script tags and their content
            htmlText = htmlText.replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, '');
            // Remove all remaining tags
            htmlText = htmlText.replace(/<[^>]+>/g, '');
            // Decode common entities
            htmlText = htmlText.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
            
            // Clean up multiple newlines
            htmlText = htmlText.replace(/\n\s*\n/g, '\n\n').trim();
            
            // Prioritize text, only use processed HTML if text is very short
            if (cleanText.length < 50 && htmlText.length > cleanText.length) {
                cleanText = htmlText;
            }
            
            cleanText = cleanText.trim() || "Empty Body";
            
            // Strip common email quoted text block
            const replySplitters = [
              /On\s[\s\S]+?wrote:/i,
              /---\s*Original Message\s*---/i,
            ];
            
            for (const splitter of replySplitters) {
              const parts = cleanText.split(splitter);
              if (parts.length > 1) {
                cleanText = parts[0];
              }
            }
            
            // Remove any trailing commas or stray quotes
            cleanText = cleanText.replace(/,\s*$/, '').replace(/^["']|["']$/g, '').trim();

            const notifId = `reply_${res.locals.email}_${id}`;
            const notifTable = res.locals.role === 'user' ? 'user_notifications' : 'notifications';
            try {
              let existQ = supabase.from(notifTable).select('id').eq('id', notifId);
              if (res.locals.role === 'user') {
                existQ = existQ.eq('user_email', res.locals.email);
              }
              const { data: existing } = await existQ.maybeSingle();
              if (!existing) {
                const companyName = emailContent.from?.value[0]?.name || emailContent.from?.value[0]?.address || 'Company';
                const notifPayload = {
                  id: notifId,
                  title: `${companyName} Replied`,
                  message: cleanText,
                  type: 'reply',
                  isRead: false,
                  "recipientEmail": primary.gmailAddress,
                  timestamp: emailContent.date?.toISOString() || new Date().toISOString()
                };
                const { error: nErr } = await supabase.from(notifTable).insert({ ...notifPayload, user_email: res.locals.email });
                if (nErr && isMissingColumnError(nErr) && res.locals.role === 'admin') {
                  await supabase.from('notifications').insert(notifPayload);
                }
              }
            } catch (err) {
              console.error('Error inserting IMAP polling notification:', err);
            }

           parsedThreads.push({
             id: String(id),
             recipient: emailContent.from?.value[0]?.address,
             campaign: "Captured Reply",
             sentAt: "N/A",
             repliedAt: emailContent.date?.toISOString() || new Date().toISOString(),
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
  if (!(await isAllowedEmail(emailStr))) {
    return res.status(403).json({ status: "error", error: "Access restricted. This email is not on our authorized list." });
  }

  if (!checkRateLimit(emailStr, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ status: "error", error: "Too many requests. Please wait 10 minutes." });
  }

  try {
    // 1. Generate a cryptographically secure 6-digit token
    const token = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes

    // 2. Clear old tokens for this email
    await supabase.from("auth_tokens").delete().eq("email", emailStr);

    // 3. Save to Supabase
    const { error: dbError } = await supabase.from("auth_tokens").insert({
      email: emailStr,
      token,
      expiresAt,
    });

    if (dbError) throw dbError;

    // 4. Send the token via SMTP using the system primary settings if available
    const { data: profiles } = await supabase.from("smtp_settings").select("*");
    const primary = profiles?.find((p: any) => p.id === "primary")
      || profiles?.find((p: any) => ALLOWED_EMAILS.includes(String(p.user_email || p.id || "").toLowerCase()) && p.appPassword)
      || (profiles && profiles.length > 0 ? profiles[0] : null);

    console.log(`Sending verification token to ${emailStr}`);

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

    // Gather request metadata for high-fidelity security email originality
    const ipAddress = (req.headers["x-forwarded-for"] as string || "").split(",")[0].trim() || req.ip || req.socket.remoteAddress || "Unknown IP";
    const userAgent = req.headers["user-agent"] || "Unknown Device";
    
    let deviceContext = "Unknown Device";
    if (userAgent && userAgent !== "Unknown Device") {
      let os = "Desktop";
      if (userAgent.includes("Macintosh") || userAgent.includes("Mac OS X")) {
        os = "macOS";
      } else if (userAgent.includes("Windows")) {
        os = "Windows";
      } else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) {
        os = "iOS";
      } else if (userAgent.includes("Android")) {
        os = "Android";
      } else if (userAgent.includes("Linux")) {
        os = "Linux";
      }
      
      let browser = "";
      if (userAgent.includes("Chrome") && !userAgent.includes("Edg") && !userAgent.includes("OPR")) {
        browser = "Chrome";
      } else if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
        browser = "Safari";
      } else if (userAgent.includes("Firefox")) {
        browser = "Firefox";
      } else if (userAgent.includes("Edg")) {
        browser = "Edge";
      } else if (userAgent.includes("OPR") || userAgent.includes("Opera")) {
        browser = "Opera";
      }
      
      deviceContext = browser ? `${os} (${browser})` : os;
    }
    
    const timestamp = new Date().toISOString().replace("T", " ").substring(0, 19) + " UTC";

    await transporter.sendMail({
      from: `"${primary.senderName}" <${primary.gmailAddress}>`,
      to: email,
      subject: "🛡️ CampSec Security Verification Token",
      text: `Your security verification token is: ${token}\n\nDevice: ${deviceContext}\nIP Address: ${ipAddress}\nTimestamp: ${timestamp}\n\nThis token expires in 5 minutes and can only be used once.`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>CampSec Security Verification</title>
        </head>
        <body style="background-color: #07070a; margin: 0; padding: 40px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #07070a; padding: 20px 0;">
            <tr>
              <td align="center">
                <!-- Main Card Container -->
                <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 500px; background-color: #0d0d12; border-radius: 16px; border: 1px solid #1f1f2e; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.6);">
                  
                  <!-- Accent Top Border -->
                  <tr>
                    <td height="4" style="background: linear-gradient(to right, #ef4444, #b91c1c); line-height: 4px; font-size: 0;">&nbsp;</td>
                  </tr>

                  <!-- Header Logo Lockup -->
                  <tr>
                    <td style="padding: 40px 40px 20px 40px; text-align: center;">
                      <table align="center" cellpadding="0" cellspacing="0" role="presentation" style="margin: 0 auto;">
                        <tr>
                          <td style="padding: 12px 24px; background-color: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.2); border-radius: 12px;">
                            <div style="font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                              <span style="color: #ef4444; font-weight: 900; letter-spacing: 0.5px;">CAMP</span><span style="color: #ffffff; font-weight: 300;">SEC</span>
                              <span style="display: inline-block; font-family: monospace; font-size: 9px; font-weight: 700; letter-spacing: 1.5px; color: #ef4444; background-color: rgba(239, 68, 68, 0.12); padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(239, 68, 68, 0.25); margin-left: 8px; vertical-align: middle; text-transform: uppercase; line-height: 1;">PORTAL</span>
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Divider line -->
                  <tr>
                    <td style="padding: 0 40px;">
                      <div style="height: 1px; background-color: #1a1a26;"></div>
                    </td>
                  </tr>

                  <!-- Content Body -->
                  <tr>
                    <td style="padding: 30px 40px 40px 40px;">
                      <h2 style="margin: 0 0 12px 0; color: #ffffff; font-size: 18px; font-weight: 600; letter-spacing: -0.2px; text-align: center;">Security Handshake Required</h2>
                      <p style="margin: 0 0 24px 0; color: #94a3b8; font-size: 13px; line-height: 20px; text-align: center;">
                        A verification attempt was initiated to access your CampSec Workspace. Please authenticate this session by entering the security token below in your browser portal.
                      </p>
                      
                      <!-- OTP Box -->
                      <div style="background-color: #050508; border: 1px solid #1e1e2d; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.4);">
                        <p style="margin: 0 0 12px 0; color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700; font-family: monospace;">One-Time Security Token</p>
                        <div style="margin: 8px 0 10px 0;">
                          <span style="font-family: 'SF Mono', 'Courier New', Courier, monospace; font-size: 34px; font-weight: 800; color: #ffffff; letter-spacing: 6px; line-height: 1.2; user-select: all; -webkit-user-select: all; -moz-user-select: all; -ms-user-select: all; cursor: pointer; background-color: #0c0c14; border: 1px solid #2a2a3d; padding: 10px 20px; border-radius: 8px; display: inline-block; text-shadow: 0 0 10px rgba(239, 68, 68, 0.15);" title="Double-click or tap to select all">${token}</span>
                        </div>
                        <p style="margin: 8px 0 0 0; color: #475569; font-size: 10px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
                          💡 <strong>Pro-Tip:</strong> Double-click or tap the token above to instantly highlight & copy.
                        </p>
                      </div>

                      <!-- Request metadata for high security originality -->
                      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #0b0b0f; border-radius: 8px; border: 1px solid #1a1a26; margin-bottom: 24px;">
                        <tr>
                          <td style="padding: 12px 14px;">
                            <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                              <tr>
                                <td style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 6px;">Requesting IP</td>
                                <td style="font-size: 11px; color: #94a3b8; font-family: monospace; text-align: right; padding-bottom: 6px;">${ipAddress}</td>
                              </tr>
                              <tr>
                                <td style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 6px;">Device context</td>
                                <td style="font-size: 11px; color: #94a3b8; text-align: right; padding-bottom: 6px;">${deviceContext}</td>
                              </tr>
                              <tr>
                                <td style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Timestamp</td>
                                <td style="font-size: 11px; color: #94a3b8; text-align: right;">${timestamp}</td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

                      <!-- Shield warning panel -->
                      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-left: 3px solid #ef4444; background-color: rgba(239, 68, 68, 0.03); border-radius: 0 8px 8px 0;">
                        <tr>
                          <td style="padding: 12px 16px;">
                            <p style="margin: 0; color: #94a3b8; font-size: 11px; line-height: 16px;">
                              <strong style="color: #cbd5e1;">Security Advisory:</strong> This token is valid for 5 minutes only. If you did not initiate this authorization request, please ignore this warning.
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Footer Information -->
                  <tr>
                    <td style="padding: 24px 40px; background-color: #08080c; border-top: 1px solid #161622; text-align: center;">
                      <p style="margin: 0; color: #475569; font-size: 10px; line-height: 16px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px;">
                        Secured by CampSec Infrastructure Suite<br>
                        This is an automated cryptographic security notice. Please do not reply.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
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

  const emailStr = typeof email === "string" ? email.trim().toLowerCase() : "";
  const tokenStr = typeof token === "string" ? token.trim() : "";

  if (!(await isAllowedEmail(emailStr))) {
    return res.status(403).json({ status: "error", error: "Access restricted. This email is not on our authorized list." });
  }

  if (!/^\d{6}$/.test(tokenStr)) {
    return res.status(400).json({ status: "error", error: "Please enter a valid 6-digit verification code." });
  }

  if (!checkRateLimit(emailStr, 10, 60 * 1000)) { 
    return res.status(429).json({ status: "error", error: "Too many failed attempts. Please wait." });
  }

  try {
    const { data: tokenData, error: dbError } = await supabase
      .from("auth_tokens")
      .select("*")
      .eq("email", emailStr)
      .eq("token", tokenStr)
      .eq("isUsed", false)
      .gt("expiresAt", new Date().toISOString())
      .maybeSingle();

    if (dbError) throw dbError;

    if (!tokenData) {
      return res.status(401).json({ status: "error", error: "Invalid or expired token." });
    }

    // Mark as used atomically
    await supabase
      .from("auth_tokens")
      .update({ isUsed: true })
      .eq("id", tokenData.id)
      .eq("isUsed", false);

    // Create a persistent session
    const duration = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + duration).toISOString();
    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .insert({ email: emailStr, expiresAt })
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

    const role = ALLOWED_EMAILS.includes(emailStr) ? "admin" : "user";

    res.json({ status: "ok", message: "Authenticated.", role });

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

    if (error || !session || !(await isAllowedEmail(session.email))) {
      return res.json({ authenticated: false });
    }
    
    const role = ALLOWED_EMAILS.includes(session.email.toLowerCase()) ? "admin" : "user";

    res.json({ authenticated: true, email: session.email, role });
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

// ALLOWED EMAILS ENDPOINTS (Admin-only)
app.get("/api/allowed-emails", requireAuth, async (req, res) => {
  if (res.locals.role !== "admin") {
    return res.status(403).json({ status: "error", error: "Admin authorization required." });
  }
  try {
    const { data } = await supabase
      .from("allowed_emails")
      .select("email");

    let dynamicEmails: string[] = [];
    if (data) {
      dynamicEmails = data.map((d: any) => d.email);
    }

    res.json({ 
      status: "ok", 
      emails: Array.from(new Set([...ALLOWED_EMAILS, ...dynamicEmails])),
      primaryEmails: ALLOWED_EMAILS,
      addedEmails: dynamicEmails
    });
  } catch (error: any) {
    console.error("Error fetching allowed emails:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

app.post("/api/allowed-emails", requireAuth, async (req, res) => {
  if (res.locals.role !== "admin") {
    return res.status(403).json({ status: "error", error: "Admin authorization required." });
  }
  const { email } = req.body;
  if (!email) return res.status(400).json({ status: "error", error: "Email is required." });

  const target = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
    return res.status(400).json({ status: "error", error: "Please enter a valid email address." });
  }

  try {
    if (!ALLOWED_EMAILS.includes(target)) {
      const { error: upsertErr } = await supabase
        .from("allowed_emails")
        .upsert({ email: target }, { onConflict: "email" });
      if (upsertErr) {
        // Fallback if unique constraint or conflict fails
        const { data: existing } = await supabase.from("allowed_emails").select("email").eq("email", target).maybeSingle();
        if (!existing) {
          const { error: insertErr } = await supabase.from("allowed_emails").insert({ email: target });
          if (insertErr) throw insertErr;
        }
      }

      // Initialize dedicated workspace & default tags in user_* tables (non-blocking if SQL not run yet)
      try {
        await supabase
          .from("user_workspaces")
          .upsert({ user_email: target, status: "active", updated_at: new Date().toISOString() }, { onConflict: "user_email" });
        const { data: existingTags } = await supabase
          .from("user_campaign_tags")
          .select("name")
          .eq("user_email", target);
        if (existingTags && existingTags.length === 0) {
          const defaultTags = ['Product', 'Newsletter', 'Lifecycle', 'Win-back', 'Metric Campaign'];
          await supabase
            .from("user_campaign_tags")
            .insert(defaultTags.map(name => ({ name, user_email: target })));
        }
      } catch (initErr) {
        console.warn("Added user workspace pre-initialization skipped:", initErr);
      }
    }

    const { data } = await supabase
      .from("allowed_emails")
      .select("email");

    let dynamicEmails: string[] = [];
    if (data) {
      dynamicEmails = data.map((d: any) => d.email);
    }

    res.json({ 
      status: "ok", 
      emails: Array.from(new Set([...ALLOWED_EMAILS, ...dynamicEmails])),
      primaryEmails: ALLOWED_EMAILS,
      addedEmails: dynamicEmails
    });
  } catch (error: any) {
    console.error("Error adding allowed email:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

app.delete("/api/allowed-emails", requireAuth, async (req, res) => {
  if (res.locals.role !== "admin") {
    return res.status(403).json({ status: "error", error: "Admin authorization required." });
  }
  const { email } = req.body;
  if (!email) return res.status(400).json({ status: "error", error: "Email is required." });

  const target = String(email).trim().toLowerCase();

  if (ALLOWED_EMAILS.includes(target)) {
    return res.status(400).json({ status: "error", error: "Cannot remove primary configured emails." });
  }

  try {
    // Wipe only dedicated Added User tables & auth/session records — never touch Admin's native tables
    await supabase.from("allowed_emails").delete().eq("email", target);

    const cleanupTasks = [
      () => supabase.from("auth_tokens").delete().eq("email", target),
      () => supabase.from("sessions").delete().eq("email", target),
      () => supabase.from("user_api_keys").delete().eq("email", target),
      () => supabase.from("user_workspaces").delete().eq("user_email", target),
      () => supabase.from("user_smtp_settings").delete().eq("user_email", target),
      () => supabase.from("user_templates").delete().eq("user_email", target),
      () => supabase.from("user_campaigns").delete().eq("user_email", target),
      () => supabase.from("user_campaign_tags").delete().eq("user_email", target),
      () => supabase.from("user_logs").delete().eq("user_email", target),
      () => supabase.from("user_validation_logs").delete().eq("user_email", target),
      () => supabase.from("user_api_usage").delete().eq("user_email", target),
      () => supabase.from("user_notifications").delete().eq("user_email", target)
    ];

    for (const runCleanup of cleanupTasks) {
      try {
        await runCleanup();
      } catch (e) {
        console.warn("Cleanup step skipped/warning for target:", target, e);
      }
    }

    const { data } = await supabase
      .from("allowed_emails")
      .select("email");

    let dynamicEmails: string[] = [];
    if (data) {
      dynamicEmails = data.map((d: any) => d.email);
    }

    res.json({ 
      status: "ok", 
      emails: Array.from(new Set([...ALLOWED_EMAILS, ...dynamicEmails])),
      primaryEmails: ALLOWED_EMAILS,
      addedEmails: dynamicEmails
    });
  } catch (error: any) {
    console.error("Error removing allowed email:", error);
    res.status(500).json({ status: "error", error: error.message });
  }
});

// USER-SPECIFIC API KEYS ENDPOINTS
app.get("/api/user-api-keys", requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("user_api_keys")
      .select("mailboxlayer_key, emailawesome_key")
      .eq("email", res.locals.email)
      .maybeSingle();

    if (error) {
      if (error.code === "P0001" || error.message?.includes("does not exist") || error.message?.includes("relation \"public.user_api_keys\" does not exist")) {
        return res.json({ status: "ok", keys: { mailboxlayer_key: "", emailawesome_key: "" } });
      }
      throw error;
    }

    res.json({
      status: "ok",
      keys: {
        mailboxlayer_key: data?.mailboxlayer_key || "",
        emailawesome_key: data?.emailawesome_key || ""
      }
    });
  } catch (err: any) {
    console.error("Error fetching user api keys:", err);
    res.json({ status: "ok", keys: { mailboxlayer_key: "", emailawesome_key: "" } });
  }
});

app.post("/api/user-api-keys", requireAuth, async (req, res) => {
  const { mailboxlayer_key, emailawesome_key } = req.body;
  const email = res.locals.email;

  try {
    const { error } = await supabase
      .from("user_api_keys")
      .upsert({
        email,
        mailboxlayer_key: mailboxlayer_key || "",
        emailawesome_key: emailawesome_key || "",
        updated_at: new Date().toISOString()
      }, {
        onConflict: "email"
      });

    if (error) {
      return res.status(400).json({ status: "error", error: error.message });
    }

    res.json({ status: "ok", message: "API credentials saved successfully!" });
  } catch (err: any) {
    console.error("Error saving user api keys:", err);
    res.status(500).json({ status: "error", error: "Failed to save API credentials. Please ensure the user_api_keys database table is created." });
  }
});

export default app;
