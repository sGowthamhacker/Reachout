import express from "express";
import path from "path";
import nodemailer from "nodemailer";
import dns from "dns";
import { promisify } from "util";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

const resolveMxAsync = promisify(dns.resolveMx);

// Validate MX Records endpoint
app.post("/api/validate-mx", async (req, res) => {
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
app.post("/api/validate-email-pro", async (req, res) => {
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
    // NOTE: Assuming this endpoint structure based on common REST API patterns. 
    // Please verify this endpoint with EmailAwesome documentation.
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
        // Assuming EmailAwesome return structure similar to what our app expects for status: ok
        // We might need to adjust this based on actual EmailAwesome API response
        isError = false; // Reset error if this succeeds
        // Normalize the response if needed
        if (data.status !== "ok") {
            // Check if it's an error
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
        raw: data // Add raw data for debugging
      });
    }

    // Process valid output (Assuming Mailboxlayer-like response as standard, adjust if needed for EmailAwesome)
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
// We will receive SMTP settings from the frontend instead for this specific design
app.post("/api/send-email", async (req, res) => {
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
  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({ status: "error", error: error.message || 'Failed to send' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
