import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Clock,
  Copy,
  Droplets,
  HeartPulse,
  Loader2,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import {
  deleteEmergencyContact,
  deleteHouseRule,
  saveEmergencyContact,
  saveHouseRule,
} from '../lib/messService';
import { ContactCategory, EmergencyContact, HouseRule, Language, RuleCategory } from '../types';

interface HouseRulesTabProps {
  messId: string;
  houseRules: HouseRule[];
  emergencyContacts: EmergencyContact[];
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const CONTACT_CATEGORIES: {
  id: ContactCategory;
  en: string;
  bn: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  { id: 'landlord', en: 'Landlord', bn: 'বাড়িওয়ালা', icon: <Building2 className="w-4 h-4" />, accent: 'bg-amber-500/15 text-amber-400 ring-amber-500/25' },
  { id: 'maid', en: 'Cook / Maid', bn: 'বুয়া / খালা', icon: <Sparkles className="w-4 h-4" />, accent: 'bg-purple-500/15 text-purple-400 ring-purple-500/25' },
  { id: 'gas_water', en: 'Gas / Water', bn: 'গ্যাস / পানি', icon: <Droplets className="w-4 h-4" />, accent: 'bg-cyan-500/15 text-cyan-400 ring-cyan-500/25' },
  { id: 'wifi', en: 'WiFi / ISP', bn: 'ওয়াইফাই', icon: <Wifi className="w-4 h-4" />, accent: 'bg-[#3B82F6]/15 text-[#60A5FA] ring-[#3B82F6]/25' },
  { id: 'electrician', en: 'Electrician / Fix', bn: 'ইলেকট্রিশিয়ান', icon: <Wrench className="w-4 h-4" />, accent: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25' },
  { id: 'hospital', en: 'Emergency / Clinic', bn: 'হাসপাতাল / জরুরি', icon: <HeartPulse className="w-4 h-4" />, accent: 'bg-[#FF5A5F]/15 text-[#FF5A5F] ring-[#FF5A5F]/25' },
  { id: 'other', en: 'Other', bn: 'অন্যান্য', icon: <Phone className="w-4 h-4" />, accent: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/25' },
];

const RULE_CATEGORIES: {
  id: RuleCategory;
  en: string;
  bn: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  { id: 'timing', en: 'Timing & Gate', bn: 'সময় ও গেট', icon: <Clock className="w-4 h-4" />, accent: 'bg-amber-500/15 text-amber-400 ring-amber-500/25' },
  { id: 'meals', en: 'Meals & Dining', bn: 'মিল ও খাবার', icon: <UtensilsCrossed className="w-4 h-4" />, accent: 'bg-[#FF5A5F]/15 text-[#FF5A5F] ring-[#FF5A5F]/25' },
  { id: 'guests', en: 'Guests Policy', bn: 'গেস্ট নীতিমালা', icon: <Users className="w-4 h-4" />, accent: 'bg-[#3B82F6]/15 text-[#60A5FA] ring-[#3B82F6]/25' },
  { id: 'cleanliness', en: 'Cleanliness', bn: 'পরিষ্কার-পরিচ্ছন্নতা', icon: <Sparkles className="w-4 h-4" />, accent: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25' },
  { id: 'finance', en: 'Bills & Deposits', bn: 'বিল ও জমা', icon: <Wallet className="w-4 h-4" />, accent: 'bg-purple-500/15 text-purple-400 ring-purple-500/25' },
  { id: 'general', en: 'General', bn: 'সাধারণ নিয়ম', icon: <ShieldCheck className="w-4 h-4" />, accent: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/25' },
];

export const HouseRulesTab: React.FC<HouseRulesTabProps> = ({
  messId,
  houseRules,
  emergencyContacts,
  currentUserUid,
  isAdmin,
  lang,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [sectionTab, setSectionTab] = useState<'rules' | 'contacts'>('rules');
  const [filterCat, setFilterCat] = useState<'all' | RuleCategory>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<HouseRule | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RuleCategory>('general');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Emergency Contacts state
  const [cFormOpen, setCFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCategory, setCCategory] = useState<ContactCategory>('landlord');
  const [cNote, setCNote] = useState('');
  const [cSaving, setCSaving] = useState(false);
  const [cConfirmDeleteId, setCConfirmDeleteId] = useState<string | null>(null);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);

  const sortedContacts = useMemo(
    () =>
      [...emergencyContacts].sort(
        (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
      ),
    [emergencyContacts],
  );

  const openCreateContact = () => {
    setEditingContact(null);
    setCName('');
    setCPhone('');
    setCCategory('landlord');
    setCNote('');
    setCFormOpen(true);
  };

  const openEditContact = (c: EmergencyContact) => {
    setEditingContact(c);
    setCName(c.name);
    setCPhone(c.phone);
    setCCategory(c.category);
    setCNote(c.note);
    setCFormOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || cPhone.trim().length < 3) return;
    setCSaving(true);
    try {
      await saveEmergencyContact({
        messId,
        name: cName,
        phone: cPhone,
        category: cCategory,
        note: cNote,
        createdBy: currentUserUid,
        existingId: editingContact?.id,
      });
      setCFormOpen(false);
      setEditingContact(null);
      onToast(isBn ? 'কন্টাক্ট সংরক্ষিত হয়েছে!' : 'Contact saved!');
    } catch {
      onToast(isBn ? 'সেভ করা যায়নি।' : 'Failed to save contact.', 'error');
    } finally {
      setCSaving(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await deleteEmergencyContact(messId, id);
      setCConfirmDeleteId(null);
      onToast(isBn ? 'কন্টাক্ট মুছে ফেলা হয়েছে।' : 'Contact removed.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Delete failed.', 'error');
    }
  };

  const handleCopyPhone = async (c: EmergencyContact) => {
    try {
      await navigator.clipboard.writeText(c.phone);
      setCopiedPhoneId(c.id);
      onToast(isBn ? 'নম্বর কপি হয়েছে!' : 'Phone number copied!');
      window.setTimeout(() => setCopiedPhoneId(null), 1800);
    } catch {
      onToast(isBn ? 'কপি করা যায়নি।' : 'Could not copy number.', 'error');
    }
  };

  const sortedRules = useMemo(
    () =>
      [...houseRules]
        .filter((r) => filterCat === 'all' || r.category === filterCat)
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    [houseRules, filterCat],
  );

  const openCreate = () => {
    setEditingRule(null);
    setTitle('');
    setDescription('');
    setCategory('general');
    setFormOpen(true);
  };

  const openEdit = (rule: HouseRule) => {
    setEditingRule(rule);
    setTitle(rule.title);
    setDescription(rule.description);
    setCategory(rule.category);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    try {
      await saveHouseRule({
        messId,
        title,
        description,
        category,
        order: editingRule?.order ?? houseRules.length + 1,
        createdBy: currentUserUid,
        existingId: editingRule?.id,
      });
      setFormOpen(false);
      setEditingRule(null);
      onToast(isBn ? 'নিয়ম সংরক্ষিত হয়েছে!' : 'House rule saved!');
    } catch {
      onToast(isBn ? 'সেভ করা যায়নি।' : 'Failed to save rule.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteHouseRule(messId, id);
      setConfirmDeleteId(null);
      onToast(isBn ? 'নিয়ম মুছে ফেলা হয়েছে।' : 'Rule removed.');
    } catch {
      onToast(isBn ? 'মোছা যায়নি।' : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight theme-title text-zinc-900 dark:text-white">
            {isBn ? 'মেসের নিয়মাবলী' : 'House Rules'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isBn
              ? 'বাসায় ফেরার সময়, গেস্ট মিল, পরিষ্কার-পরিচ্ছন্নতা এবং বিল দেওয়ার নিয়ম এক জায়গায় সাজিয়ে রাখুন।'
              : 'Keep gate timing, guest policy, cleanliness, and bill deadlines crystal clear for everyone.'}
          </p>
        </div>

        {isAdmin && sectionTab === 'rules' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-lg shadow-[#FF5A5F]/20 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন নিয়ম যোগ' : 'Add Rule'}
          </button>
        )}

        {isAdmin && sectionTab === 'contacts' && (
          <button
            type="button"
            onClick={openCreateContact}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-lg shadow-[#FF5A5F]/20 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন কন্টাক্ট যোগ' : 'Add Contact'}
          </button>
        )}
      </div>

      {/* Segmented Switcher */}
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-black/[0.04] dark:bg-[#14151C] border border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setSectionTab('rules')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            sectionTab === 'rules'
              ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/20'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <ScrollText className="w-3.5 h-3.5" />
          {isBn ? `মেসের নিয়মাবলী (${houseRules.length})` : `Rules (${houseRules.length})`}
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('contacts')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            sectionTab === 'contacts'
              ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white shadow-md shadow-[#FF5A5F]/20'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          {isBn ? `জরুরি কন্টাক্ট (${sortedContacts.length})` : `Contacts (${sortedContacts.length})`}
        </button>
      </div>

      {sectionTab === 'contacts' ? (
        <div className="space-y-5">
          {cFormOpen && isAdmin && (
            <form
              onSubmit={handleSaveContact}
              className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[#FF5A5F]/25 animate-enter"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  {editingContact
                    ? isBn ? 'কন্টাক্ট সম্পাদনা' : 'Edit Contact'
                    : isBn ? 'নতুন জরুরি কন্টাক্ট যোগ করুন' : 'Add Emergency Contact'}
                </h2>
                <button
                  type="button"
                  onClick={() => setCFormOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder={isBn ? 'নাম (যেমন: বাড়িওয়ালা / ওয়াইফাই সাপোর্ট)' : 'Name'}
                  className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  maxLength={24}
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder={isBn ? 'ফোন নম্বর (017...)' : 'Phone number'}
                  className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm font-mono text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
                />
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value as ContactCategory)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#0D0F16] border border-white/10 text-sm text-white focus:border-[#FF5A5F] focus:outline-none"
                >
                  {CONTACT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isBn ? c.bn : c.en}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                maxLength={160}
                value={cNote}
                onChange={(e) => setCNote(e.target.value)}
                placeholder={isBn ? 'নোট (যেমন: সকাল ৯টা–রাত ১০টা খোলা)' : 'Optional note...'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:bg-white/10 cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={cSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer"
                >
                  {cSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isBn ? 'সেভ করুন' : 'Save Contact'}
                </button>
              </div>
            </form>
          )}

          {sortedContacts.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center space-y-2">
              <Phone className="w-8 h-8 text-zinc-500 mx-auto" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {isBn ? 'এখনো কোনো জরুরি কন্টাক্ট যোগ করা হয়নি' : 'No emergency contacts added yet'}
              </p>
              <p className="text-xs text-zinc-500">
                {isBn
                  ? 'বাড়িওয়ালা, বুয়া, গ্যাস/পানি, ওয়াইফাই, ইলেকট্রিশিয়ান ও হাসপাতালের নম্বর সংরক্ষণ করুন।'
                  : 'Save landlord, maid, gas, WiFi, electrician, and emergency clinic numbers here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {sortedContacts.map((contact) => {
                const meta = CONTACT_CATEGORIES.find((c) => c.id === contact.category) || CONTACT_CATEGORIES[6];
                const dialPhone = contact.phone.replace(/[^0-9+]/g, '');
                return (
                  <div key={contact.id} className="glass-card rounded-3xl p-5 flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-2xl ring-1 flex items-center justify-center shrink-0 ${meta.accent}`}>
                          {meta.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10.5px] font-semibold text-zinc-500 uppercase tracking-wider">
                            {isBn ? meta.bn : meta.en}
                          </span>
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                            {contact.name}
                          </h3>
                          <div className="font-mono text-xs text-zinc-500 dark:text-zinc-300 mt-0.5">
                            {contact.phone}
                          </div>
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditContact(contact)}
                            aria-label="Edit contact"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {cConfirmDeleteId === contact.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteContact(contact.id)}
                              className="px-2 py-1 rounded-lg bg-[#FF5A5F] text-white text-[10px] font-semibold cursor-pointer"
                            >
                              {isBn ? 'মুছুন' : 'Delete'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCConfirmDeleteId(contact.id)}
                              aria-label="Delete contact"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {contact.note && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{contact.note}</p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`tel:${dialPhone}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-semibold transition-colors"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        {isBn ? 'কল করুন' : 'Call'}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(contact)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-white/[0.12] text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {copiedPhoneId === contact.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {isBn ? 'কপি' : 'Copy'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition ${
            filterCat === 'all'
              ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white'
              : 'bg-black/[0.04] dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-300'
          }`}
        >
          {isBn ? 'সব নিয়ম' : 'All'}
        </button>
        {RULE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition ${
              filterCat === c.id
                ? 'bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white'
                : 'bg-black/[0.04] dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-300'
            }`}
          >
            {isBn ? c.bn : c.en}
          </button>
        ))}
      </div>

      {/* Form */}
      {formOpen && isAdmin && (
        <form
          onSubmit={handleSave}
          className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[#FF5A5F]/25 animate-enter"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {editingRule
                ? isBn
                  ? 'নিয়ম সম্পাদনা'
                  : 'Edit Rule'
                : isBn
                  ? 'নতুন মেস নিয়ম যোগ করুন'
                  : 'Add House Rule'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBn ? 'নিয়মের শিরোনাম (যেমন: রাত ১১টার পর গেট বন্ধ)' : 'Rule title'}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RuleCategory)}
              className="px-3.5 py-2.5 rounded-xl bg-[#0D0F16] border border-white/10 text-sm text-white focus:border-[#FF5A5F] focus:outline-none"
            >
              {RULE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {isBn ? c.bn : c.en}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            required
            maxLength={360}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isBn ? 'নিয়মটি সংক্ষেপে পরিষ্কার করে লিখুন...' : 'Explain the rule clearly...'}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-white/10 text-sm text-zinc-900 dark:text-white focus:border-[#FF5A5F] focus:outline-none resize-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:bg-white/10 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF5A5F] to-[#E11D48] text-white cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isBn ? 'সেভ করুন' : 'Save Rule'}
            </button>
          </div>
        </form>
      )}

      {/* Rules Grid */}
      {sortedRules.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-2">
          <ScrollText className="w-8 h-8 text-zinc-500 mx-auto" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {isBn ? 'এখনো কোনো মেসের নিয়ম যোগ করা হয়নি' : 'No house rules added yet'}
          </p>
          <p className="text-xs text-zinc-500">
            {isAdmin
              ? isBn
                ? '“নতুন নিয়ম যোগ” বাটনে ক্লিক করে মেসের গুরুত্বপূর্ণ নিয়মগুলো লিখে রাখুন।'
                : 'Add clear guidelines so every roommate stays on the same page.'
              : isBn
                ? 'অ্যাডমিন নিয়ম যোগ করলে এখানে দেখা যাবে।'
                : 'Mess rules will appear here once added by an admin.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedRules.map((rule, idx) => {
            const meta = RULE_CATEGORIES.find((c) => c.id === rule.category) || RULE_CATEGORIES[5];
            return (
              <div
                key={rule.id}
                className="glass-card rounded-3xl p-5 flex flex-col gap-3 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-2xl ring-1 flex items-center justify-center shrink-0 ${meta.accent}`}>
                      {meta.icon}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10.5px] font-semibold text-zinc-500 uppercase tracking-wider">
                        #{idx + 1} · {isBn ? meta.bn : meta.en}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white leading-snug">
                        {rule.title}
                      </h3>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(rule)}
                        aria-label="Edit rule"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === rule.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(rule.id)}
                          className="px-2 py-1 rounded-lg bg-[#FF5A5F] text-white text-[10.5px] font-semibold cursor-pointer"
                        >
                          {isBn ? 'মুছুন' : 'Delete'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rule.id)}
                          aria-label="Delete rule"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {rule.description}
                </p>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}
    </div>
  );
};
