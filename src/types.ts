/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SMTPSettings {
  id?: string;
  gmailAddress: string;
  appPassword: string;
  senderName: string;
  senderAvatar: string;
  host: string;
  port: number;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string;
  createdAt: string;
}

export type CampaignTag = string;

export type CampaignStatus = 'draft' | 'sending' | 'completed' | 'paused';

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  body?: string;
  templateId: string;
  status: CampaignStatus;
  recipients: string[];
  tag: CampaignTag | null;
  openRate: number; // e.g. 64 for 64%
  clickRate: number; // e.g. 24 for 24%
  sentCount: number;
  totalRecipients: number;
  timestamp: string;
  scheduledAt?: string;
}

export interface SendLog {
  id: string;
  recipient: string;
  subject: string;
  campaignId?: string;
  campaignName: string;
  launchId?: string; // Unique ID for each campaign run/launch
  status: 'success' | 'failed' | 'pending';
  timestamp: string;
  error?: string;
}

export interface ValidationLog {
  id: string;
  email: string;
  isValid: boolean;
  timestamp: string;
  mxRecords?: string[];
  error?: string;
  details?: string;
  provider?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'reply' | 'success' | 'alert';
  isRead: boolean;
  recipientEmail?: string;
  timestamp: string;
}

export interface UsageLog {
  id: string;
  email: string;
  type: 'send' | 'validation';
  provider: string;
  timestamp: string;
  details?: string;
}

