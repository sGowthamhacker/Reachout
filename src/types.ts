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

export type CampaignTag = 'Product' | 'Newsletter' | 'Lifecycle' | 'Win-back' | 'Metric Campaign';

export type CampaignStatus = 'draft' | 'sending' | 'completed' | 'paused';

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  templateId: string;
  status: CampaignStatus;
  recipients: string[];
  tag: CampaignTag;
  openRate: number; // e.g. 64 for 64%
  clickRate: number; // e.g. 24 for 24%
  sentCount: number;
  totalRecipients: number;
  timestamp: string;
}

export interface SendLog {
  id: string;
  recipient: string;
  subject: string;
  campaignName: string;
  status: 'success' | 'failed' | 'pending';
  timestamp: string;
  error?: string;
}
