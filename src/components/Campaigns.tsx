/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Plus, Trash2, Edit3, Filter, Calendar, CheckCircle, AlertCircle, ExternalLink, ChevronDown, ChevronUp, X, FileText, MailOpen, Loader2, Clock, ChevronLeft, ChevronRight, Play, Send } from 'lucide-react';
import { Campaign, CampaignTag, EmailTemplate } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface CampaignsProps {
  campaigns: Campaign[];
  templates: EmailTemplate[];
  onAddCampaign: (campaign: Campaign) => void;
  onDeleteCampaign: (id: string, name: string) => void;
  onDeleteCampaignsByTag: (tag: string) => void;
  onStartCampaignSend?: (id: string) => void;
  logs: any[];
  campaignTags: string[];
  onDeleteTag: (tag: string) => Promise<void>;
  onRenameTag: (oldName: string, newName: string) => Promise<void>;
  showConfirm: (options: {
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
  }) => void;
  sendingStatuses: { [campaignId: string]: { recipient: string, status: 'sending' | 'success' | 'error' }[] };
  activeSendingCampaignId: string | null;
}

export default function Campaigns({ 
  campaigns, 
  templates, 
  onAddCampaign, 
  onDeleteCampaign,
  onDeleteCampaignsByTag,
  onStartCampaignSend,
  logs,
  campaignTags,
  onDeleteTag,
  onRenameTag,
  showConfirm,
  sendingStatuses,
  activeSendingCampaignId
}: CampaignsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('All Sets');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [confirmClearTag, setConfirmClearTag] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [expandedMaintenanceId, setExpandedMaintenanceId] = useState<string | null>(null);
  
  React.useEffect(() => {
    if (activeSendingCampaignId) {
      setExpandedMaintenanceId(activeSendingCampaignId);
    }
  }, [activeSendingCampaignId]);

  // Tab to switch between normal campaigns and scheduled campaigns
  const [campaignTypeTab, setCampaignTypeTab] = useState<'normal' | 'scheduled'>('normal');

  // Pagination states
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 15;

  // Reset page on filter changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFilter, campaignTypeTab, sortOrder]);
  
  // View campaign details
  const [viewingCampaign, setViewingCampaign] = useState<Campaign | null>(null);
  const [showAllRecipients, setShowAllRecipients] = useState(false);

  // Rename tag state
  const [isRenamingTag, setIsRenamingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  // Lock body scroll when viewing modal and reset recipient toggle
  React.useEffect(() => {
    const mainElement = document.querySelector('main');
    if (viewingCampaign) {
      if (mainElement) mainElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      if (mainElement) mainElement.style.overflow = '';
      document.body.style.overflow = '';
      setShowAllRecipients(false);
    }
    return () => {
      if (mainElement) mainElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [viewingCampaign]);

  // New inline campaign states
  const [newCampName, setNewCampName] = useState('');
  const [newCampSubject, setNewCampSubject] = useState('');
  const [newCampTag, setNewCampTag] = useState<CampaignTag>(campaignTags[0] || '');
  const [newCampTemplateId, setNewCampTemplateId] = useState('');
  const [newCampRecipientsText, setNewCampRecipientsText] = useState('');
  const [formErr, setFormErr] = useState('');

  // Sync selectedFilter and newCampTag when campaignTags change (e.g. after wipe/reset)
  React.useEffect(() => {
    if (selectedFilter !== 'All Sets' && !campaignTags.includes(selectedFilter)) {
      setSelectedFilter('All Sets');
    }
    if (newCampTag && !campaignTags.includes(newCampTag)) {
      setNewCampTag(campaignTags[0] || '');
    }
  }, [campaignTags]);

  // Filtering tags config
  const filterTags = ['All Sets', ...campaignTags];

  // Search and Tag Filter application
  const filteredCampaigns = campaigns.filter(camp => {
    const isScheduled = camp.scheduledAt && camp.status === 'draft';
    const matchesType = campaignTypeTab === 'normal' ? !isScheduled : isScheduled;

    const matchesSearch = 
      camp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      camp.subject.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesTag = selectedFilter === 'All Sets' || camp.tag === selectedFilter;

    return matchesType && matchesSearch && matchesTag;
  });

  // Sort campaigns by timestamp
  const sortedCampaigns = [...filteredCampaigns].sort((a, b) => {
    const timeA = new Date(a.timestamp || 0).getTime();
    const timeB = new Date(b.timestamp || 0).getTime();
    return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
  });

  const totalPages = Math.ceil(sortedCampaigns.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCampaigns = sortedCampaigns.slice(indexOfFirstItem, indexOfLastItem);

  // Inline submit action
  const handleDeleteCampaignLocal = (id: string, name: string) => {
    onDeleteCampaign(id, name);
  };

  const handleClearSetLocal = (tag: string) => {
    showConfirm({
      title: 'Purge Dataset',
      message: `Are you absolutely sure? This will permanently DELETE all campaign records and activity logs associated with the "${tag}" outreach set. This action is irreversible.`,
      confirmText: 'Purge Set',
      onConfirm: () => {
        onDeleteCampaignsByTag(tag);
        setConfirmClearTag(null);
      }
    });
  }

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampName.trim() || !newCampSubject.trim() || !newCampRecipientsText.trim()) {
      setFormErr('Please complete all required fields (*).');
      return;
    }

    // process recipients
    const emails = newCampRecipientsText
      .split(/[\s,;\n]+/)
      .map(e => e.trim())
      .filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

    if (emails.length === 0) {
      setFormErr('At least one valid email address is required.');
      return;
    }

    if (editingCampaign) {
      const updatedCampaign: Campaign = {
        ...editingCampaign,
        name: newCampName.trim(),
        subject: newCampSubject.trim(),
        templateId: newCampTemplateId || 'custom',
        recipients: emails,
        tag: newCampTag,
        totalRecipients: emails.length,
      };
      onAddCampaign(updatedCampaign);
    } else {
      // Seed realistic open & click rate metrics for this newly completed campaign so the metrics fill wonderfully
      const finalOpenRate = Math.round(55 + Math.random() * 35); // mock metrics inside 55-90 range
      const finalClickRate = Math.round(finalOpenRate * 0.4);

      const newCampaign: Campaign = {
        id: `camp-${Date.now()}`,
        name: newCampName.trim(),
        subject: newCampSubject.trim(),
        templateId: newCampTemplateId || 'custom',
        status: 'completed', // Created inline form defaults immediately to beautiful complete status
        recipients: emails,
        tag: newCampTag,
        openRate: finalOpenRate,
        clickRate: finalClickRate,
        sentCount: emails.length,
        totalRecipients: emails.length,
        timestamp: new Date().toISOString(),
      };

      onAddCampaign(newCampaign);
    }

    // reset fields
    setNewCampName('');
    setNewCampSubject('');
    setNewCampRecipientsText('');
    setNewCampTemplateId('');
    setNewCampTag(campaignTags[0] || '');
    setFormErr('');
    setIsFormOpen(false);
    setEditingCampaign(null);
  };

  const handleEditClick = (camp: Campaign) => {
    setEditingCampaign(camp);
    setNewCampName(camp.name);
    setNewCampSubject(camp.subject);
    setNewCampTag(camp.tag);
    setNewCampTemplateId(camp.templateId);
    setNewCampRecipientsText(camp.recipients.join(', '));
    setIsFormOpen(true);
  };

  const handleTemplateSelection = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tempId = e.target.value;
    setNewCampTemplateId(tempId);
    const matched = templates.find(t => t.id === tempId);
    if (matched) {
      setNewCampSubject(matched.subject);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1, 
      transition: { staggerChildren: 0.1 } 
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30, filter: 'blur(4px)' },
    visible: { 
      opacity: 1, 
      y: 0, 
      filter: 'blur(0px)',
      transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as any } 
    }
  };

  return (
    <motion.div 
      className="space-y-6" 
      id="campaigns-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      
      {/* Campaign Type Tab switcher (Sent/Active vs Scheduled/Pending) */}
      <motion.div variants={itemVariants} className="flex bg-neutral-900 p-1.5 rounded-xl border border-neutral-800 max-w-lg">
        <button
          onClick={() => setCampaignTypeTab('normal')}
          className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            campaignTypeTab === 'normal'
              ? 'bg-neutral-800 text-white border border-neutral-700 shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-500" />
          <span>Active & Sent ({campaigns.filter(c => !(c.scheduledAt && c.status === 'draft')).length})</span>
        </button>
        <button
          onClick={() => setCampaignTypeTab('scheduled')}
          className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            campaignTypeTab === 'scheduled'
              ? 'bg-neutral-800 text-white border border-neutral-700 shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4 text-purple-400" />
          <span>Scheduled / Pending ({campaigns.filter(c => !!(c.scheduledAt && c.status === 'draft')).length})</span>
        </button>
      </motion.div>
      
      {/* Search and Navigation Ribbon */}
      <motion.div variants={itemVariants} className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-800 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 bg-neutral-900/50">
          {/* Tab Filter items */}
          <div id="filter-tabs-bar" className="flex flex-wrap items-center gap-1.5 flex-1">
            {filterTags.map(tag => (
              <button
                key={tag}
                id={`filter-btn-${tag.toLowerCase()}`}
                onClick={() => setSelectedFilter(tag)}
                className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-all ${
                  selectedFilter === tag
                    ? 'bg-neutral-800 text-white border border-neutral-700'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
                }`}
              >
                {tag}
              </button>
            ))}

            {selectedFilter !== 'All Sets' && (
              <div className="flex items-center gap-2 ml-auto md:ml-2">
                {isRenamingTag ? (
                  <div className="flex items-center gap-1.5 animate-fadeIn">
                    <input 
                      type="text" 
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      className="bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-xs text-white outline-none"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onRenameTag(selectedFilter, newTagName);
                          setSelectedFilter(newTagName);
                          setIsRenamingTag(false);
                        }
                      }}
                    />
                    <button 
                      onClick={() => {
                        onRenameTag(selectedFilter, newTagName);
                        setSelectedFilter(newTagName);
                        setIsRenamingTag(false);
                      }}
                      className="px-2 py-1 bg-white text-black text-[10px] font-bold rounded"
                    >
                      SAVE
                    </button>
                    <button onClick={() => setIsRenamingTag(false)} className="px-2 py-1 bg-neutral-800 text-neutral-400 text-[10px] font-bold rounded hover:text-white">
                      CANCEL
                    </button>
                  </div>
                ) : confirmClearTag === selectedFilter ? (
                  <div className="flex items-center gap-1.5 animate-fadeIn">
                    <span className="text-[10px] text-red-500 font-bold uppercase trekking-wider px-2">Purge '{selectedFilter}' content?</span>
                    <button
                      onClick={() => {
                        onDeleteCampaignsByTag(selectedFilter);
                        setConfirmClearTag(null);
                      }}
                      className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded hover:bg-red-700 transition-colors"
                    >
                      PURGE
                    </button>
                    <button
                      onClick={() => setConfirmClearTag(null)}
                      className="px-2 py-1 bg-neutral-800 text-neutral-400 text-[10px] font-bold rounded hover:text-white"
                    >
                      CANCEL
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setIsRenamingTag(true);
                        setNewTagName(selectedFilter);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-neutral-500 hover:text-white hover:bg-neutral-800 rounded-md text-xs font-medium transition-all"
                      title="Rename this set"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleClearSetLocal(selectedFilter)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-neutral-500 hover:text-red-500 hover:bg-red-500/5 rounded-md text-xs font-medium transition-all"
                      title="Clear campaigns in this set"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Set</span>
                    </button>

                    <button
                      onClick={async () => {
                        showConfirm({
                          title: 'Remove Outreach Tab',
                          message: `Permanently remove the outreach set "${selectedFilter}" and unlink its campaigns? Campaigns will remain but will be untagged.`,
                          confirmText: 'Remove Tab',
                          onConfirm: async () => {
                            await onDeleteTag(selectedFilter);
                            setSelectedFilter('All Sets');
                          }
                        });
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-neutral-500 hover:text-red-400 hover:bg-red-500/5 rounded-md text-xs font-bold tracking-tight transition-all border border-neutral-800 hover:border-red-500/20"
                      title="Remove tag entirely"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>REMOVE TAB</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            {/* Search */}
            <div className="relative flex-1 md:w-64">
              <input 
                id="campaigns-search-input"
                type="text" 
                placeholder="Search campaigns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg pl-9 pr-4 py-2 text-sm text-white outline-none placeholder-neutral-500 transition-colors"
              />
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>

            {/* Sort Toggle */}
            <button
              id="campaigns-sort-toggle-btn"
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-1.5 px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white border border-neutral-700 rounded-lg text-sm font-medium transition-colors shadow-sm cursor-pointer shrink-0"
              title={`Sorted ${sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}. Click to toggle.`}
            >
              {sortOrder === 'desc' ? (
                <>
                  <ChevronDown className="w-4 h-4 text-red-500 shrink-0" />
                  <span>Newest</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-4 h-4 text-red-500 shrink-0" />
                  <span>Oldest</span>
                </>
              )}
            </button>

            {/* Create inline button toggle */}
            <button
              id="toggle-inline-form-btn"
              onClick={() => setIsFormOpen(!isFormOpen)}
              className="flex items-center gap-1 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm cursor-pointer shrink-0"
            >
              {isFormOpen ? <ChevronUp className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>New</span>
            </button>
          </div>
        </div>

        {/* Accordion Form for Inline Creation */}
        {isFormOpen && (
          <form 
            id="inline-campaign-form"
            onSubmit={handleCreateCampaign}
            className="bg-neutral-900 border-b border-neutral-800 p-6 space-y-4 animate-slideDown"
          >
            <div className="flex justify-between items-start pb-3 border-b border-neutral-800">
              <div>
                <h3 className="text-md font-bold text-white">{editingCampaign ? 'Edit Campaign' : 'Create Inline Campaign'}</h3>
                <p className="text-xs text-neutral-400 mt-0.5">{editingCampaign ? 'Update campaign details and recipients' : 'Quickly register external campaign records and logs'}</p>
              </div>
              <button 
                type="button" 
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingCampaign(null);
                }}
                className="text-neutral-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="inline-camp-name" className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">Campaign Name*</label>
                <input
                  id="inline-camp-name"
                  type="text"
                  required
                  placeholder="Product Feature Focus"
                  value={newCampName}
                  onChange={(e) => setNewCampName(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg py-2 px-3 text-sm text-white outline-none focus:border-red-500 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="inline-camp-tag" className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">Campaign Set</label>
                <select
                  id="inline-camp-tag"
                  value={newCampTag}
                  onChange={(e) => setNewCampTag(e.target.value as CampaignTag)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg py-2 px-3 text-sm text-white outline-none focus:border-red-500 transition-colors"
                >
                  {campaignTags.map(tag => (
                    <option key={tag} value={tag}>{tag}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inline-camp-template" className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">Seed Template</label>
                <select
                  id="inline-camp-template"
                  value={newCampTemplateId}
                  onChange={handleTemplateSelection}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg py-2 px-3 text-sm text-white outline-none focus:border-red-500 transition-colors"
                >
                  <option value="">-- No reference template --</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="inline-camp-subject" className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">Subject Line*</label>
                <input
                  id="inline-camp-subject"
                  type="text"
                  required
                  placeholder="Hi {name}, see what's new"
                  value={newCampSubject}
                  onChange={(e) => setNewCampSubject(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg py-2 px-3 text-sm text-white outline-none focus:border-red-500 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="inline-camp-recipients" className="block text-xs uppercase tracking-wider text-neutral-400 mb-1">Recipients (comma separated)*</label>
                <input
                  id="inline-camp-recipients"
                  type="text"
                  required
                  placeholder="alice@mail.com, bob@mail.com"
                  value={newCampRecipientsText}
                  onChange={(e) => setNewCampRecipientsText(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg py-2 px-3 text-sm text-white outline-none focus:border-red-500 transition-colors"
                />
              </div>
            </div>

            {formErr && (
              <div className="text-xs text-red-500 flex items-center gap-1.5 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <AlertCircle className="w-4 h-4" />
                <span>{formErr}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    id="inline-campaign-submit"
                    className="px-5 py-2 bg-white hover:bg-neutral-200 text-black font-medium text-sm rounded-lg transition-colors"
                  >
                    {editingCampaign ? 'Save Changes' : 'Save Campaign'}
                  </button>
            </div>
          </form>
        )}

        {/* List of Campaigns */}
        <div className="flex-1 overflow-y-auto px-2 pb-12 flex flex-col gap-3" id="campaigns-grid-layout">
          <AnimatePresence mode="popLayout">
          {currentCampaigns.map((camp) => {
            let labelText = 'Needs Warming';
            let bgBar = 'bg-red-500';
            
            if (camp.openRate >= 80) {
              labelText = 'Gold Standard';
              bgBar = 'bg-yellow-500';
            } else if (camp.openRate >= 50) {
              labelText = 'Healthy';
              bgBar = 'bg-green-500';
            }

            const progressPercent = camp.totalRecipients > 0 
              ? Math.round((camp.sentCount / camp.totalRecipients) * 100) 
              : 0;

            return (
              <motion.div variants={itemVariants}
                layout
                exit={{ opacity: 0, scale: 0.95, height: 0, marginTop: 0, marginBottom: 0, filter: 'blur(5px)', transition: { duration: 0.3 } }}
                key={camp.id} 
                id={`campaign-card-${camp.id}`}
                className={`transition-all duration-300 cursor-pointer block w-full p-5 rounded-xl border ${
                  camp.status === 'sending' 
                     ? 'border-blue-500/30 bg-blue-500/5 shadow-[0_0_20px_rgba(59,130,246,0.05)]' 
                     : 'border-neutral-800/60 bg-neutral-900/40 hover:bg-neutral-800/80 hover:border-neutral-700/80 hover:shadow-xl hover:shadow-black/20 group'
                }`}
                onClick={() => {
                  if (camp.status !== 'sending') setViewingCampaign(camp);
                }}
              >
                <AnimatePresence mode="wait">
                  {camp.status === 'sending' ? (
                    <motion.div
                      key="dispatching-view"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.3 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <div className="flex items-center justify-between px-4 py-3 border rounded-lg overflow-hidden relative bg-blue-500/5 border-blue-500/10">
                        <motion.div 
                          className="absolute inset-0 bg-blue-500/5"
                          initial={{ x: '-100%' }}
                          animate={{ x: '100%' }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                        />
                        <div className="flex items-center gap-3">
                          <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                          <span className="text-xs font-black uppercase tracking-widest relative z-10 text-blue-500">
                            Dispatching: {camp.name}
                          </span>
                        </div>
                        <span className="text-sm font-black relative z-10 text-blue-500">{progressPercent || 0}%</span>
                      </div>
                      
                      {sendingStatuses[camp.id] && (
                        <div className="bg-neutral-950/50 border border-neutral-800/50 rounded-lg p-4 max-h-64 overflow-y-auto custom-scrollbar flex flex-col gap-2 font-mono w-full">
                          {sendingStatuses[camp.id].map((status, index) => (
                            <div key={index} className="flex justify-between items-center text-[11px] text-neutral-400 gap-4 flex-wrap border-b border-neutral-800/30 pb-2 last:border-0 last:pb-0">
                              <span className="truncate flex-1">{status.recipient}</span>
                              <span className={`shrink-0 font-bold ${status.status === 'success' ? 'text-emerald-500' : status.status === 'error' ? 'text-red-500' : 'text-blue-500 animate-pulse'}`}>
                                {status.status === 'success' ? '200 OK' : status.status === 'error' ? 'ERROR' : 'Sending...'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="normal-view"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.3 }}
                      className="w-full flex flex-col gap-6"
                    >
                      <div className="flex flex-col md:flex-row md:items-center gap-6 w-full">
                        <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-bold text-white group-hover:text-red-500 transition-colors tracking-tight">
                      {camp.name}
                    </h3>
                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border tracking-widest uppercase ring-4 transition-all duration-300 ${
                      camp.status === 'completed'
                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 ring-emerald-500/5'
                        : camp.status === 'paused'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/20 ring-amber-500/5'
                        : camp.scheduledAt
                        ? 'bg-purple-500/10 text-purple-500 border-purple-500/20 ring-purple-500/5'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700 ring-neutral-500/5'
                    }`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-white shrink-0 ${
                             camp.status === 'completed' ? 'bg-emerald-500' : 
                             camp.status === 'paused' ? 'bg-amber-500' : 
                             camp.scheduledAt ? 'bg-purple-500' : 'bg-neutral-600'
                        }`}>
                            {camp.status === 'completed' ? (
                                <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                            ) : camp.status === 'paused' ? (
                                <Clock className="w-2.5 h-2.5" strokeWidth={4} />
                            ) : camp.scheduledAt ? (
                                <Clock className="w-2.5 h-2.5" strokeWidth={4} />
                            ) : <AlertCircle className="w-2.5 h-2.5" />}
                        </div>
                      {camp.scheduledAt && camp.status === 'draft' ? 'SCHEDULED' : camp.status}
                    </div>
                  </div>
                  <p className="text-sm text-neutral-400 mb-3 block max-w-lg truncate">
                    Subject: {camp.subject}
                  </p>
                  <div className="flex items-center gap-4 text-xs font-medium text-neutral-500 border-l-2 border-neutral-800 pl-3">
                    <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> {camp.tag}</span>
                    <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {camp.scheduledAt && camp.status === 'draft' ? `Scheduled: ${new Date(camp.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : new Date(camp.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    <span className="flex items-center gap-1.5"><MailOpen className="w-3.5 h-3.5" /> {camp.totalRecipients}</span>
                  </div>
                </div>

                {/* Expanded Metrics for List View */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 w-full md:w-auto flex-shrink-0">
                  {/* Progress Meter */}
                  <div className="w-full sm:w-32">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-medium text-neutral-400">Progress</span>
                      <span className="text-xs font-bold text-white">{progressPercent}%</span>
                    </div>
                    <div className="w-full bg-neutral-800 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className="bg-white h-full rounded-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Open Rate */}
                  <div className="w-full sm:w-32">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-medium text-neutral-400">Open</span>
                      <span className="text-xs font-bold text-white">{camp.openRate}%</span>
                    </div>
                    <div className="w-full bg-neutral-800 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${bgBar}`}
                        style={{ width: `${camp.openRate}%` }}
                      />
                    </div>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center gap-2 mt-2 sm:mt-0 sm:pr-2 min-w-fit shrink-0">
                    <button
                      id={`track-campaign-${camp.id}`}
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setExpandedMaintenanceId(expandedMaintenanceId === camp.id ? null : camp.id);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                        expandedMaintenanceId === camp.id
                          ? 'bg-red-600 border-red-500 text-white shadow-lg shadow-red-600/20'
                          : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-600'
                      }`}
                      title="Maintenance Track"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">TRACK</span>
                    </button>

                    <button
                      id={`edit-campaign-${camp.id}`}
                      onClick={(e) => { e.stopPropagation(); handleEditClick(camp); }}
                      className="p-2 text-neutral-500 hover:text-white hover:bg-neutral-800 rounded transition-colors"
                      title="Edit Campaign"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      id={`delete-campaign-${camp.id}`}
                      onClick={(e) => { e.stopPropagation(); handleDeleteCampaignLocal(camp.id, camp.name); }}
                      className="p-2 text-neutral-500 hover:text-red-500 hover:bg-neutral-800 rounded transition-colors"
                      title="Delete Campaign"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Maintenance Track Expansion */}
                <AnimatePresence>
                  {expandedMaintenanceId === camp.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0, marginTop: 0 }}
                      animate={{ height: 'auto', opacity: 1, marginTop: 16 }}
                      exit={{ height: 0, opacity: 0, marginTop: 0 }}
                      className="w-full overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="bg-black/40 border border-neutral-800 rounded-xl p-5 flex flex-col gap-5">
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.5, delay: 0.1 }}
                          className="flex flex-col gap-5"
                        >
                          <div className="flex items-center justify-between border-b border-neutral-800/50 pb-3">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-red-600/10 rounded-lg">
                                <CheckCircle className="w-4 h-4 text-red-500" />
                              </div>
                              <div>
                                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Maintenance Track Feed</h4>
                                <p className="text-[10px] text-neutral-500 font-mono">Live SMTP Diagnostics for "{camp.name}"</p>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-4">
                              {camp.status === 'draft' && (
                                <button
                                  onClick={() => onStartCampaignSend?.(camp.id)}
                                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg shadow-emerald-900/20 flex items-center gap-2"
                                >
                                  <Send className="w-3 h-3" />
                                  Initiate Dispatch
                                </button>
                              )}
                              <div className="flex flex-col items-end">
                                <span className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest">Active Status</span>
                                <span className={`text-[10px] font-black uppercase tracking-tighter ${
                                  camp.status === 'completed' ? 'text-emerald-500' :
                                  camp.status === 'paused' ? 'text-amber-500' : 'text-neutral-400'
                                }`}>
                                  {camp.status} [{progressPercent}%]
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          {/* Tracker Logs */}
                          <div className="bg-neutral-950/50 border border-neutral-800/50 rounded-lg p-3 max-h-48 overflow-y-auto custom-scrollbar flex flex-col gap-1.5 font-mono">
                            {logs.filter(l => l.campaignId === camp.id || (l.campaignName === camp.name && !l.campaignId)).length > 0 ? (
                              logs.filter(l => l.campaignId === camp.id || (l.campaignName === camp.name && !l.campaignId)).reverse().map((log, idx) => (
                                <div key={idx} className="flex justify-between items-start gap-4 text-[10px] border-b border-neutral-800/30 pb-1.5 last:border-0">
                                  <div className="flex items-center gap-2 truncate">
                                    <span className="text-neutral-600">[{new Date(log.timestamp).toLocaleTimeString([], { hour12: false })}]</span>
                                    <span className="text-neutral-300 truncate">SENT: {log.recipient}</span>
                                  </div>
                                  <span className={`font-black tracking-widest ${log.status === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {log.status === 'success' ? 'OK' : 'FAIL'}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="py-8 text-center flex flex-col items-center gap-2">
                                <Loader2 className="w-5 h-5 text-neutral-800" />
                                <p className="text-[10px] text-neutral-600 uppercase tracking-widest">Awaiting local handshake authorization...</p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
          </AnimatePresence>

          {filteredCampaigns.length === 0 && (
            <div className="text-center py-16" id="campaigns-empty-view">
              <Filter className="w-8 h-8 text-neutral-600 mx-auto mb-3" />
              <p className="text-neutral-400 text-sm">
                {campaignTypeTab === 'scheduled' 
                  ? 'No scheduled campaigns match your criteria.' 
                  : 'No campaigns match your search criteria or tag category filters.'}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {campaignTypeTab === 'scheduled' 
                  ? 'Schedule campaigns on the Compose page to queue them here.' 
                  : 'Try selecting another filter or use "New Campaign".'}
              </p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 bg-neutral-900/50" id="campaigns-pagination">
            <div className="text-xs text-neutral-400">
              Showing <span className="font-semibold text-white">{indexOfFirstItem + 1}</span> to{' '}
              <span className="font-semibold text-white">
                {Math.min(indexOfLastItem, sortedCampaigns.length)}
              </span>{' '}
              of <span className="font-semibold text-white">{sortedCampaigns.length}</span> campaigns
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white disabled:opacity-40 disabled:hover:bg-neutral-800 disabled:hover:text-neutral-400 transition-all flex items-center gap-1 text-neutral-300"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-all ${
                      currentPage === page
                        ? 'bg-red-500/20 text-red-500 border-red-500/30'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:bg-neutral-700 hover:text-white'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 hover:text-white disabled:opacity-40 disabled:hover:bg-neutral-800 disabled:hover:text-neutral-400 transition-all flex items-center gap-1 text-neutral-300"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Campaign Details Modal */}
      {typeof document !== 'undefined' && document.body && 
        createPortal(
          <AnimatePresence>
            {viewingCampaign && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-overlay-scrim backdrop-blur-md popup-backdrop"
                onClick={() => setViewingCampaign(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)]"
                >
                  <div className="p-6 flex justify-between items-start border-b border-neutral-800 bg-neutral-900/50 shrink-0">
                    <div>
                      <h3 className="text-xl font-bold text-white mb-1">{viewingCampaign.name}</h3>
                      <div className="flex items-center gap-2 text-xs text-neutral-400">
                        <span className="px-2 py-0.5 rounded-full bg-neutral-800 border border-neutral-700">
                          {viewingCampaign.tag || 'No Set'}
                        </span>
                        <span>•</span>
                        <span>
                          {viewingCampaign.scheduledAt && viewingCampaign.status === 'draft' 
                            ? `Scheduled: ${new Date(viewingCampaign.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` 
                            : new Date(viewingCampaign.timestamp).toLocaleDateString()}
                        </span>
                        <span>•</span>
                        <span className={`uppercase font-bold tracking-wider ${
                          viewingCampaign.status === 'completed' ? 'text-emerald-500' :
                          viewingCampaign.status === 'sending' ? 'text-blue-500' :
                          viewingCampaign.status === 'paused' ? 'text-amber-500' :
                          (viewingCampaign.scheduledAt && viewingCampaign.status === 'draft') ? 'text-purple-500' : 'text-neutral-500'
                        }`}>
                          {viewingCampaign.scheduledAt && viewingCampaign.status === 'draft' ? 'SCHEDULED' : viewingCampaign.status}
                        </span>
                      </div>
                    </div>
                    <button 
                      onClick={() => setViewingCampaign(null)}
                      className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-4 sm:px-6 sm:py-5 shrink-0">
                    {/* Email Header */}
                    <div className="space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                        <span className="text-neutral-500 w-16 font-medium shrink-0">From:</span>
                        <span className="text-white">Active SMTP Sender Configuration</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                        <span className="text-neutral-500 w-16 font-medium shrink-0">To:</span>
                        <span className="text-white flex-1 min-w-0">
                          {showAllRecipients ? (
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-neutral-950 border border-neutral-800 rounded-lg custom-scrollbar">
                                {viewingCampaign.recipients.map((email, idx) => (
                                  <span key={idx} className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700/30 text-xs font-mono break-all">
                                    {email}
                                  </span>
                                ))}
                              </div>
                              <button
                                onClick={() => setShowAllRecipients(false)}
                                className="text-xs text-red-500 hover:text-red-400 font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                Hide full list ({viewingCampaign.totalRecipients} recipients)
                              </button>
                            </div>
                          ) : (
                            <span className="flex items-center gap-2 flex-wrap">
                              <span className="text-white max-w-[140px] xs:max-w-[180px] sm:max-w-md truncate font-mono text-xs inline-block align-middle" title={viewingCampaign.recipients.join(', ')}>
                                {viewingCampaign.recipients.join(', ')}
                              </span>
                              <span className="text-neutral-500 text-xs font-medium">
                                ({viewingCampaign.totalRecipients} recipient{viewingCampaign.totalRecipients === 1 ? '' : 's'})
                              </span>
                              {viewingCampaign.totalRecipients > 1 && (
                                <button
                                  onClick={() => setShowAllRecipients(true)}
                                  className="text-xs text-red-500 hover:text-red-400 font-semibold transition-colors ml-1 cursor-pointer"
                                >
                                  Show all
                                </button>
                              )}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-sm">
                        <span className="text-neutral-500 w-16 font-medium shrink-0">Subject:</span>
                        <span className="text-white font-medium">{viewingCampaign.subject}</span>
                      </div>
                    </div>
                  </div>

                  {/* Email Body */}
                  <div className="bg-neutral-950 border-t border-neutral-800 flex flex-col min-h-0 flex-1">
                    <div className="px-4 py-3 sm:px-6 bg-neutral-900/50 border-b border-neutral-800 shrink-0">
                      <span className="text-xs text-neutral-500 uppercase tracking-wider font-semibold">Message Preview</span>
                    </div>
                    <div className="overflow-y-auto min-h-0 flex-1">
                      <div className="p-4 sm:p-6 pb-8 sm:pb-10">
                        {(() => {
                          const template = templates.find(t => t.id === viewingCampaign.templateId);
                          const displayBody = viewingCampaign.body?.trim() || template?.body;
                          return displayBody ? (
                            <div 
                              className="prose prose-invert prose-sm max-w-none text-neutral-300 leading-relaxed whitespace-pre-wrap"
                              dangerouslySetInnerHTML={{ __html: displayBody }}
                            />
                          ) : (
                            <p className="text-neutral-500 italic text-sm">Custom message or template no longer available.</p>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.getElementById('app-root-layout') || document.body
        )}
    </motion.div>
  );
}
