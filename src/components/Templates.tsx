/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileCode, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  X, 
  ArrowLeft,
  FileText,
  Bookmark
} from 'lucide-react';
import { EmailTemplate } from '../types';

interface TemplatesProps {
  templates: EmailTemplate[];
  onSaveTemplate: (template: EmailTemplate) => void;
  onDeleteTemplate: (id: string, name: string) => void;
  onSeedTemplates: () => void;
  addToast?: (message: string, type: 'success' | 'error' | 'info') => void;
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  userRole?: string;
}

export default function Templates({ 
  templates, 
  onSaveTemplate, 
  onDeleteTemplate, 
  onSeedTemplates,
  addToast,
  fetchWithAuth,
  userRole = 'admin'
}: TemplatesProps) {
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showManageSets, setShowManageSets] = useState(false);
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('templateCategories');
    return saved ? JSON.parse(saved) : [
      'Product Launch',
      'Win-back Promo',
      'Newsletter',
      'Lifecycle',
      'Metric Campaign'
    ];
  });
  const [newSet, setNewSet] = useState('');

  // Persist categories whenever they change
  React.useEffect(() => {
    localStorage.setItem('templateCategories', JSON.stringify(customCategories));
  }, [customCategories]);

  // Form states
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState(customCategories[0]);

  const addCategory = () => {
    if (newSet && !customCategories.includes(newSet)) {
      setCustomCategories([...customCategories, newSet]);
      setNewSet('');
    }
  };

  const deleteCategory = (cat: string) => {
    const updatedCategories = customCategories.filter(c => c !== cat);
    setCustomCategories(updatedCategories);
    if (category === cat) setCategory(updatedCategories[0] || '');
  };

  const startEdit = (t: EmailTemplate) => {
    setEditingTemplate(t);
    setName(t.name);
    setSubject(t.subject);
    setBody(t.body);
    setCategory(t.category);
    setIsCreating(false);
    setShowManageSets(false);
  };

  const startCreate = () => {
    if (userRole === 'user' && templates.length >= 5) {
      if (addToast) {
        addToast('Template limit reached. Standard users are limited to 5 email blueprints. Please upgrade to Pro.', 'error');
      } else {
        alert('Template limit reached. Standard users are limited to 5 email blueprints. Please upgrade to Pro.');
      }
      return;
    }
    setIsCreating(true);
    setEditingTemplate(null);
    setName('');
    setSubject('');
    setBody('');
    setCategory('Product');
  };

  const cancelForm = () => {
    setEditingTemplate(null);
    setIsCreating(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) {
      if (addToast) addToast('Please fill out all required fields.', 'error');
      else alert('Please fill out all required fields.');
      return;
    }

    const templateToSave: EmailTemplate = {
      id: editingTemplate ? editingTemplate.id : `temp-${Date.now()}`,
      name: name.trim(),
      subject: subject.trim(),
      body: body.trim(),
      category: category,
      createdAt: editingTemplate ? editingTemplate.createdAt : new Date().toISOString()
    };

    onSaveTemplate(templateToSave);
    cancelForm();
  };

  return (
    <div className="space-y-6" id="templates-container">
      <AnimatePresence mode="wait">
        {/* Editor Panel Wrapper */}
        {(isCreating || editingTemplate) ? (
          <motion.div 
            key="template-form"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            id="template-form-panel"
            className="bg-neutral-900 border border-neutral-800 p-8 rounded-xl space-y-6 hover:border-neutral-700 transition-colors max-w-4xl mx-auto"
          >
            <div className="flex justify-between items-center pb-4 border-b border-neutral-800">
              <button 
                id="template-back-btn"
                onClick={cancelForm}
                className="flex items-center gap-2 text-sm text-neutral-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to templates</span>
              </button>
              <h3 className="font-bold text-white text-lg">
                {isCreating ? 'Create Outbound Template' : `Edit Template: ${editingTemplate?.name}`}
              </h3>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="temp-form-name">Template Name*</label>
                  <input
                    id="temp-form-name"
                    type="text"
                    required
                    placeholder="e.g. Win-back Hook V2"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-500 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="temp-form-category">Template Set</label>
                  <div className="flex gap-2">
                    <select
                      id="temp-form-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="flex-grow w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white outline-none transition-colors"
                    >
                      {customCategories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowManageSets(!showManageSets)}
                      className="p-2.5 bg-neutral-800 border border-neutral-700 rounded-lg text-neutral-400 hover:text-white"
                    >
                      {showManageSets ? <X className="w-5 h-5"/> : <Edit3 className="w-5 h-5"/>}
                    </button>
                  </div>
                  
                  {showManageSets && (
                    <div className="mt-4 p-4 bg-neutral-800 rounded-lg border border-neutral-700 space-y-3">
                      <div className="flex gap-2">
                        <input 
                          type="text"
                          value={newSet}
                          onChange={(e) => setNewSet(e.target.value)}
                          placeholder="New set name"
                          className="flex-grow bg-neutral-900 border border-neutral-700 rounded-lg py-2 px-3 text-white outline-none"
                        />
                        <button type="button" onClick={addCategory} className="bg-red-600 px-3 py-2 rounded-lg text-white text-sm">Add</button>
                      </div>
                      <div className="space-y-2">
                        <AnimatePresence>
                        {customCategories.map(cat => (
                          <motion.div 
                            layout
                            initial={{ opacity: 0, height: 0, scale: 0.9 }}
                            animate={{ opacity: 1, height: 'auto', scale: 1 }}
                            exit={{ opacity: 0, height: 0, scale: 0.8, filter: 'blur(4px)', transition: { duration: 0.2 } }}
                            key={cat} 
                            className="flex justify-between items-center bg-neutral-900 p-2 rounded text-sm text-neutral-300"
                          >
                            {cat}
                            <button type="button" onClick={() => deleteCategory(cat)} className="text-neutral-500 hover:text-red-500"><Trash2 className="w-4 h-4"/></button>
                          </motion.div>
                        ))}
                        </AnimatePresence>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-400 mb-2" htmlFor="temp-form-subject">Subject Line Theme*</label>
                <input
                  id="temp-form-subject"
                  type="text"
                  required
                  placeholder="Introductions: {name}, check out our newest features"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg py-2.5 px-4 text-white placeholder-neutral-500 outline-none transition-colors"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium text-neutral-400" htmlFor="temp-form-body">Draft Mail Content*</label>
                  <span className="text-xs text-neutral-500 font-mono">Variables: {`{name}`}, {`{sender_name}`}</span>
                </div>
                <textarea
                  id="temp-form-body"
                  required
                  rows={10}
                  placeholder={`Hi {name},&#10;&#10;Write the template body here...&#10;&#10;Cheers,&#10;{sender_name}`}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 focus:border-red-500 rounded-lg p-4 text-white placeholder-neutral-500 leading-relaxed outline-none transition-colors min-h-[220px]"
                />
                <p className="text-xs text-neutral-500 mt-2">
                  💡 Dynamic template labels will auto-swap when chosen inside the *Compose* screen.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-3 border-t border-neutral-800 pt-6">
                <button
                  type="button"
                  id="temp-cancel-btn"
                  onClick={cancelForm}
                  className="w-full sm:w-auto justify-center px-4 py-2 rounded-lg text-sm font-medium text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="temp-save-btn"
                  className="w-full sm:w-auto justify-center flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Template</span>
                </button>
              </div>
            </form>
          </motion.div>
        ) : (
          <motion.div
            key="templates-list"
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="space-y-6"
          >
             {/* Header row with stats info */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-neutral-800/0 pb-0">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold text-white">Email Templates</h2>
                  {userRole === 'user' && (
                    <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-semibold rounded-full font-mono">
                      {templates.length} / 5 Standard Limit
                    </span>
                  )}
                </div>
                <p className="text-sm text-neutral-400 mt-1">Modular email blueprints saved in localStorage</p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <button
                  id="seed-templates-btn"
                  onClick={onSeedTemplates}
                  className="w-full sm:w-auto justify-center bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-gray-300 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 text-red-500" />
                  <span>Import Default Blueprints</span>
                </button>

                <button
                  id="create-template-btn"
                  onClick={startCreate}
                  className="w-full sm:w-auto justify-center bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Template</span>
                </button>
              </div>
            </div>

            {/* 3-Column Grid of templates */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="templates-grid-3col">
              <AnimatePresence mode="popLayout">
                {templates.map(t => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8, filter: 'blur(5px)', transition: { duration: 0.2 } }}
                    key={t.id}
                    id={`template-card-${t.id}`}
                    className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 hover:border-neutral-700 transition group flex flex-col justify-between"
                  >
                    <div className="space-y-4 mb-4">
                    {/* Category badge */}
                    <div className="flex justify-between items-start mb-4">
                      <span className="px-2.5 py-1 bg-red-500/10 text-red-500 rounded text-xs font-medium border border-red-500/20">
                        {t.category}
                      </span>
                      
                      <div className="flex gap-2 transition-opacity">
                        <button
                          id={`edit-template-${t.id}`}
                          onClick={() => startEdit(t)}
                          className="text-neutral-500 hover:text-white transition-colors"
                          title="Edit template content"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        
                        <button
                          id={`delete-template-${t.id}`}
                          onClick={() => {
                            onDeleteTemplate(t.id, t.name);
                          }}
                          className="text-neutral-500 hover:text-red-500 transition-colors"
                          title="Delete Template"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Template Title */}
                    <h3 className="font-bold text-white mb-2 truncate">
                      {t.name}
                    </h3>

                    {/* Body Snippet */}
                    <p className="text-sm text-neutral-400 mb-4 line-clamp-2">
                      {t.body}
                    </p>
                  </div>

                  {/* Footer section */}
                  <div className="flex items-center justify-between text-xs text-neutral-500 pt-4 border-t border-neutral-800">
                    <span>{t.body.split(/\s+/).length} words</span>
                    <span className="truncate max-w-[120px]" title={t.subject}>{t.subject}</span>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>

              {templates.length === 0 && (
                <div className="col-span-1 md:col-span-2 lg:col-span-3 text-center py-16 bg-neutral-900 border border-neutral-800 rounded-xl border-dashed">
                  <FileCode className="w-8 h-8 text-neutral-500 mx-auto mb-3" />
                  <p className="text-neutral-400 text-sm">No email blueprints created.</p>
                  <p className="text-neutral-500 text-sm mt-1">Click "Create Template" to register your first blueprint outline.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
