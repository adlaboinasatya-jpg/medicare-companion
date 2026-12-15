import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  HeartHandshake,
  History,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  Radio,
  Save,
  Star,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { AppSettings, CallLogEntry, FamilyContact } from '../types';
import { TRANSLATIONS } from '../data/translations';
import {
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
  isValidPhoneNumber,
} from '../utils/phone';

interface SupportCallPanelProps {
  mode: 'elderly' | 'caregiver';
  settings: AppSettings;
  callLogs: CallLogEntry[];
  onUpdateElderlyContact: (data: {
    elderlyName: string;
    elderlyPhone: string;
    elderlyNotes: string;
  }) => void;
  onAddFamilyContact: (contact: Omit<FamilyContact, 'id'>) => void;
  onUpdateFamilyContact: (id: string, updates: Partial<FamilyContact>) => void;
  onDeleteFamilyContact: (id: string) => void;
  onSetPrimaryFamilyContact: (id: string) => void;
  onInitiateRealCall: (target: {
    name: string;
    relation: string;
    phone: string;
    role: 'elderly' | 'family';
    channel: 'Phone Call' | 'SMS' | 'WhatsApp';
    skipDialTrigger?: boolean;
  }) => void;
}

export const SupportCallPanel: React.FC<SupportCallPanelProps> = ({
  mode,
  settings,
  callLogs,
  onUpdateElderlyContact,
  onAddFamilyContact,
  onUpdateFamilyContact,
  onDeleteFamilyContact,
  onSetPrimaryFamilyContact,
  onInitiateRealCall,
}) => {
  const t = TRANSLATIONS[settings.language];

  // Elderly contact edit state
  const [editingElderly, setEditingElderly] = useState(false);
  const [elderlyNameDraft, setElderlyNameDraft] = useState(settings.elderlyName);
  const [elderlyPhoneDraft, setElderlyPhoneDraft] = useState(settings.elderlyPhone);
  const [elderlyNotesDraft, setElderlyNotesDraft] = useState(
    settings.elderlyNotes || 'Home Mobile • Primary Care Recipient'
  );
  const [elderlyError, setElderlyError] = useState('');

  // Family contact edit state
  const [editingFamilyId, setEditingFamilyId] = useState<string | null>(null);
  const [famDraft, setFamDraft] = useState({
    name: '',
    relation: '',
    phone: '',
    notes: '',
  });
  const [famError, setFamError] = useState('');

  // Add new family contact state
  const [addingFamily, setAddingFamily] = useState(false);
  const [newFam, setNewFam] = useState({
    name: '',
    relation: '',
    phone: '',
    notes: '',
    isPrimary: false,
  });
  const [newFamError, setNewFamError] = useState('');

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyNumber = (key: string, phone: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phone).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const startEditElderly = () => {
    setElderlyNameDraft(settings.elderlyName);
    setElderlyPhoneDraft(settings.elderlyPhone);
    setElderlyNotesDraft(settings.elderlyNotes || '');
    setElderlyError('');
    setEditingElderly(true);
  };

  const saveElderlyEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!elderlyNameDraft.trim()) {
      setElderlyError('Please enter the elderly person name.');
      return;
    }
    if (!isValidPhoneNumber(elderlyPhoneDraft)) {
      setElderlyError('Enter a valid phone number (7–15 digits, e.g. +91 98480 54321).');
      return;
    }
    onUpdateElderlyContact({
      elderlyName: elderlyNameDraft.trim(),
      elderlyPhone: elderlyPhoneDraft.trim(),
      elderlyNotes: elderlyNotesDraft.trim() || 'Primary Care Recipient',
    });
    setEditingElderly(false);
    setElderlyError('');
  };

  const startEditFamily = (contact: FamilyContact) => {
    setEditingFamilyId(contact.id);
    setFamDraft({
      name: contact.name,
      relation: contact.relation,
      phone: contact.phone,
      notes: contact.notes ?? '',
    });
    setFamError('');
  };

  const saveFamilyEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!famDraft.name.trim()) {
      setFamError('Please enter contact name.');
      return;
    }
    if (!isValidPhoneNumber(famDraft.phone)) {
      setFamError('Enter a valid phone number (7–15 digits).');
      return;
    }
    onUpdateFamilyContact(id, {
      name: famDraft.name.trim(),
      relation: famDraft.relation.trim() || 'Family',
      phone: famDraft.phone.trim(),
      notes: famDraft.notes.trim(),
    });
    setEditingFamilyId(null);
    setFamError('');
  };

  const handleAddFamilySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFam.name.trim()) {
      setNewFamError('Please enter contact name.');
      return;
    }
    if (!isValidPhoneNumber(newFam.phone)) {
      setNewFamError('Enter a valid phone number (7–15 digits, e.g. +91 98480 12345).');
      return;
    }
    onAddFamilyContact({
      name: newFam.name.trim(),
      relation: newFam.relation.trim() || 'Family',
      phone: newFam.phone.trim(),
      notes: newFam.notes.trim(),
      isPrimary: newFam.isPrimary,
    });
    setNewFam({ name: '', relation: '', phone: '', notes: '', isPrimary: false });
    setNewFamError('');
    setAddingFamily(false);
  };

  const familyContacts = settings.familyContacts ?? [];

  const elderlySmsBody = `Hi ${settings.elderlyName}, checking in from MediCare Companion to make sure you are safe and taking your medicines on time.`;
  const familySmsBody = `Hello, this is ${settings.elderlyName} via MediCare Companion. Please give me a call when you can.`;

  const formatDuration = (secs?: number) => {
    if (!secs || secs <= 0) return null;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <section
      id="support-call-system"
      className="overflow-hidden rounded-3xl border-2 border-[#0D7377]/25 bg-white shadow-sm"
    >
      {/* Top Real-Time Support Call System Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#E2ECEB] bg-gradient-to-r from-[#084C52] via-[#0D7377] to-[#115E63] px-6 py-5 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
            <PhoneCall className="h-6 w-6 text-[#99F6E4]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/25 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-[#BBF7D0] ring-1 ring-[#4ADE80]/40 uppercase">
                <Radio className="h-3 w-3 animate-pulse text-[#4ADE80]" />
                Real-Time Phone Line Ready
              </span>
              <span className="text-xs font-semibold text-white/75">
                Direct Mobile Dialer • SMS • WhatsApp
              </span>
            </div>
            <h3 className="mt-1 text-xl font-extrabold sm:text-2xl">
              {t.supportCallTitle}
            </h3>
            <p className="text-xs font-medium text-white/80 sm:text-sm">
              {t.supportCallSubtitle}
            </p>
          </div>
        </div>
      </div>

      {/* TWO-COLUMN CONTACT SYSTEM: ELDERLY PERSON CONTACT | FAMILY CONTACTS */}
      <div className="grid divide-y divide-[#EAE4D9] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* ============================================================
            COLUMN 1: ELDERLY PERSON CONTACT
           ============================================================ */}
        <div className="flex flex-col bg-[#FCFBF8] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-[#1C252C] sm:text-lg">
                  {t.elderlyContactCol}
                </h4>
                <p className="text-xs font-semibold text-[#5B6B76]">
                  Care recipient&rsquo;s direct phone number
                </p>
              </div>
            </div>

            {!editingElderly && (
              <button
                type="button"
                onClick={startEditElderly}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D2C6] bg-white px-3 py-2 text-xs font-extrabold text-[#084C52] shadow-2xs transition hover:bg-[#E6F4F3] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.editContact}</span>
              </button>
            )}
          </div>

          {editingElderly ? (
            <form
              onSubmit={saveElderlyEdit}
              className="space-y-3 rounded-2xl border-2 border-[#0D7377]/35 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                  Update Elderly Person Contact
                </p>
                <button
                  type="button"
                  onClick={() => setEditingElderly(false)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                  Elderly Person Name
                </label>
                <input
                  type="text"
                  value={elderlyNameDraft}
                  onChange={(e) => setElderlyNameDraft(e.target.value)}
                  placeholder="e.g. Lakshmi Devi"
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                  Phone Number (Include Country Code, e.g. +91)
                </label>
                <input
                  type="tel"
                  value={elderlyPhoneDraft}
                  onChange={(e) => setElderlyPhoneDraft(e.target.value)}
                  placeholder="+91 98480 54321"
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                  Note / Device Label
                </label>
                <input
                  type="text"
                  value={elderlyNotesDraft}
                  onChange={(e) => setElderlyNotesDraft(e.target.value)}
                  placeholder="e.g. Home Mobile • Bedroom Phone"
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C] focus:border-[#0D7377] focus:outline-none"
                />
              </div>

              {elderlyError && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {elderlyError}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Contact</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingElderly(false)}
                  className="rounded-xl border border-[#D8D2C6] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] hover:bg-[#F5F1E9] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-1 flex-col justify-between rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-br from-[#FFFDF7] to-white p-5 shadow-2xs">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E]">
                      <HeartHandshake className="h-3.5 w-3.5" />
                      Elderly Care Recipient
                    </span>
                    <h5 className="mt-2 text-2xl font-extrabold text-[#1C252C]">
                      {settings.elderlyName}
                    </h5>
                    <p className="mt-0.5 text-xs font-semibold text-[#5B6B76]">
                      {settings.elderlyNotes || 'Home Mobile • Primary Care Recipient'}
                    </p>
                  </div>
                </div>

                {/* Clickable Phone Number Display */}
                <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[#EFEBE2] bg-[#FAF8F4] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-5 w-5 text-[#0D7377]" />
                    <span className="text-lg font-extrabold tracking-wide text-[#1C252C]">
                      {settings.elderlyPhone}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyNumber('elderly', settings.elderlyPhone)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D8D2C6] bg-white px-2.5 py-1.5 text-xs font-bold text-[#475569] transition hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    {copiedKey === 'elderly' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                        <span className="text-[#16A34A]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Real Phone Call, SMS & WhatsApp Actions */}
              <div className="mt-5 space-y-2.5">
                <a
                  href={buildTelHref(settings.elderlyPhone)}
                  onClick={() =>
                    onInitiateRealCall({
                      name: settings.elderlyName,
                      relation: 'Elderly Person',
                      phone: settings.elderlyPhone,
                      role: 'elderly',
                      channel: 'Phone Call',
                      skipDialTrigger: true,
                    })
                  }
                  className={`flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#15803D] px-5 font-extrabold text-white shadow-sm transition hover:bg-[#166534] active:scale-[0.98] ${
                    mode === 'elderly' ? 'py-4 text-lg' : 'py-3.5 text-base'
                  }`}
                >
                  <PhoneCall className="h-5 w-5" />
                  <span>
                    {t.callNow} • {settings.elderlyName.split(' ')[0]}
                  </span>
                </a>

                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={buildSmsHref(settings.elderlyPhone, elderlySmsBody)}
                    onClick={() =>
                      onInitiateRealCall({
                        name: settings.elderlyName,
                        relation: 'Elderly Person',
                        phone: settings.elderlyPhone,
                        role: 'elderly',
                        channel: 'SMS',
                        skipDialTrigger: true,
                      })
                    }
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#0D7377]/30 bg-[#E6F4F3] px-3 py-2.5 text-xs font-extrabold text-[#084C52] transition hover:bg-[#D2ECEA] sm:text-sm"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>Send SMS</span>
                  </a>

                  <a
                    href={buildWhatsAppHref(settings.elderlyPhone, elderlySmsBody)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onInitiateRealCall({
                        name: settings.elderlyName,
                        relation: 'Elderly Person',
                        phone: settings.elderlyPhone,
                        role: 'elderly',
                        channel: 'WhatsApp',
                        skipDialTrigger: true,
                      })
                    }
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-3 py-2.5 text-xs font-extrabold text-[#166534] transition hover:bg-[#DCFCE7] sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================
            COLUMN 2: FAMILY CONTACTS
           ============================================================ */}
        <div className="flex flex-col bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6F4F3] text-[#084C52]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-[#1C252C] sm:text-lg">
                  {t.familyContactCol} ({familyContacts.length})
                </h4>
                <p className="text-xs font-semibold text-[#5B6B76]">
                  Tap to dial family &amp; caregivers directly
                </p>
              </div>
            </div>

            {!addingFamily && (
              <button
                type="button"
                onClick={() => {
                  setAddingFamily(true);
                  setNewFamError('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#084C52] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.addFamilyContact}</span>
              </button>
            )}
          </div>

          {/* Add New Family Contact Form */}
          {addingFamily && (
            <form
              onSubmit={handleAddFamilySubmit}
              className="mb-4 space-y-3 rounded-2xl border-2 border-[#0D7377]/35 bg-[#F2FAF9] p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                  Add New Family / Emergency Contact
                </p>
                <button
                  type="button"
                  onClick={() => setAddingFamily(false)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                    Contact Name *
                  </label>
                  <input
                    type="text"
                    value={newFam.name}
                    onChange={(e) =>
                      setNewFam((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Suresh / Dr. Rao"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                    Relation
                  </label>
                  <input
                    type="text"
                    value={newFam.relation}
                    onChange={(e) =>
                      setNewFam((p) => ({ ...p, relation: e.target.value }))
                    }
                    placeholder="e.g. Son, Daughter, Doctor"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={newFam.phone}
                    onChange={(e) =>
                      setNewFam((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="+91 98480 12345"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={newFam.notes}
                    onChange={(e) =>
                      setNewFam((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="e.g. Lives nearby"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#084C52] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFam.isPrimary}
                  onChange={(e) =>
                    setNewFam((p) => ({ ...p, isPrimary: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#0D7377]"
                />
                <span>Set as Primary Family Caregiver (receives escalation alerts)</span>
              </label>

              {newFamError && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {newFamError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Family Contact</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddingFamily(false)}
                  className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] hover:bg-[#F5F1E9] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Family Contacts Cards */}
          <div className="space-y-3.5">
            {familyContacts.map((contact) => {
              const isEditing = editingFamilyId === contact.id;

              if (isEditing) {
                return (
                  <form
                    key={contact.id}
                    onSubmit={(e) => saveFamilyEdit(e, contact.id)}
                    className="space-y-3 rounded-2xl border-2 border-[#0D7377]/40 bg-[#F7FBF9] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                        Edit Family Contact
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingFamilyId(null)}
                        className="rounded-lg p-1 text-[#64748B] hover:bg-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                          Name
                        </label>
                        <input
                          type="text"
                          value={famDraft.name}
                          onChange={(e) =>
                            setFamDraft((p) => ({ ...p, name: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                          Relation
                        </label>
                        <input
                          type="text"
                          value={famDraft.relation}
                          onChange={(e) =>
                            setFamDraft((p) => ({
                              ...p,
                              relation: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                        />
                      </div>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={famDraft.phone}
                          onChange={(e) =>
                            setFamDraft((p) => ({ ...p, phone: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#475569]">
                          Note
                        </label>
                        <input
                          type="text"
                          value={famDraft.notes}
                          onChange={(e) =>
                            setFamDraft((p) => ({ ...p, notes: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-bold text-[#1C252C]"
                        />
                      </div>
                    </div>

                    {famError && (
                      <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                        {famError}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Changes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFamilyId(null)}
                        className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#475569] hover:bg-[#F5F1E9] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={contact.id}
                  className={`rounded-2xl border-2 p-4 transition ${
                    contact.isPrimary
                      ? 'border-[#0D7377]/35 bg-[#F4FBFB]'
                      : 'border-[#E6DFD3] bg-[#FCFBF8]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h5 className="text-lg font-extrabold text-[#1C252C]">
                          {contact.name}
                        </h5>
                        <span className="rounded-full bg-[#E6F4F3] px-2.5 py-0.5 text-[11px] font-extrabold text-[#084C52]">
                          {contact.relation}
                        </span>
                        {contact.isPrimary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0D7377] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                            <Star className="h-3 w-3 fill-current" />
                            Primary
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-extrabold text-[#084C52]">
                        <Phone className="h-3.5 w-3.5" />
                        <span>{contact.phone}</span>
                      </p>
                      {contact.notes && (
                        <p className="mt-0.5 text-xs font-medium text-[#5B6B76]">
                          {contact.notes}
                        </p>
                      )}
                    </div>

                    {/* Quick Manage Buttons */}
                    <div className="flex items-center gap-1">
                      {!contact.isPrimary && (
                        <button
                          type="button"
                          onClick={() => onSetPrimaryFamilyContact(contact.id)}
                          title="Set as Primary Contact"
                          className="rounded-lg border border-[#D8D2C6] bg-white px-2 py-1.5 text-[11px] font-bold text-[#475569] transition hover:border-[#0D7377] hover:text-[#084C52] cursor-pointer"
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyNumber(contact.id, contact.phone)}
                        title="Copy Phone Number"
                        className="rounded-lg border border-[#D8D2C6] bg-white p-1.5 text-[#475569] transition hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        {copiedKey === contact.id ? (
                          <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditFamily(contact)}
                        title="Edit Contact"
                        className="rounded-lg border border-[#D8D2C6] bg-white p-1.5 text-[#084C52] transition hover:bg-[#E6F4F3] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {familyContacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteFamilyContact(contact.id)}
                          title="Delete Contact"
                          className="rounded-lg border border-[#D8D2C6] bg-white p-1.5 text-[#64748B] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Real Call, SMS & WhatsApp Action Buttons */}
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <a
                      href={buildTelHref(contact.phone)}
                      onClick={() =>
                        onInitiateRealCall({
                          name: contact.name,
                          relation: contact.relation,
                          phone: contact.phone,
                          role: 'family',
                          channel: 'Phone Call',
                          skipDialTrigger: true,
                        })
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 font-extrabold text-white shadow-2xs transition active:scale-[0.98] ${
                        contact.isPrimary
                          ? 'bg-[#0D7377] hover:bg-[#084C52]'
                          : 'bg-[#1E293B] hover:bg-[#0F172A]'
                      } ${mode === 'elderly' ? 'py-3.5 text-base' : 'py-2.5 text-sm'}`}
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span>
                        {t.callNow} • {contact.name.split(' ')[0]}
                      </span>
                    </a>

                    <a
                      href={buildSmsHref(contact.phone, familySmsBody)}
                      onClick={() =>
                        onInitiateRealCall({
                          name: contact.name,
                          relation: contact.relation,
                          phone: contact.phone,
                          role: 'family',
                          channel: 'SMS',
                          skipDialTrigger: true,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D7377]/30 bg-white px-3 py-2.5 text-xs font-extrabold text-[#084C52] transition hover:bg-[#E6F4F3]"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>SMS</span>
                    </a>

                    <a
                      href={buildWhatsAppHref(contact.phone, familySmsBody)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        onInitiateRealCall({
                          name: contact.name,
                          relation: contact.relation,
                          phone: contact.phone,
                          role: 'family',
                          channel: 'WhatsApp',
                          skipDialTrigger: true,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-3 py-2.5 text-xs font-extrabold text-[#166534] transition hover:bg-[#DCFCE7]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Real-Time Support Call Activity Strip */}
      {callLogs.length > 0 && (
        <div className="border-t border-[#EAE4D9] bg-[#F7F4EE] px-5 py-4 sm:px-6">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
              <History className="h-4 w-4" />
              <span>Real-Time Support Call Log ({callLogs.length})</span>
            </div>
            <span className="text-[11px] font-semibold text-[#5B6B76]">
              Connected via native phone dialer &amp; messaging
            </span>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {callLogs.slice(0, 6).map((log) => {
              const dur = formatDuration(log.durationSeconds);
              return (
                <div
                  key={log.id}
                  className="flex min-w-[235px] shrink-0 items-center justify-between gap-3 rounded-2xl border border-[#E2DCD0] bg-white px-3.5 py-2.5 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                          log.targetRole === 'elderly'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#E6F4F3] text-[#084C52]'
                        }`}
                      >
                        {log.channel}
                      </span>
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        {log.timestamp}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-extrabold text-[#1C252C]">
                      {log.targetName} ({log.targetRelation})
                    </p>
                    <p className="text-[11px] font-semibold text-[#5B6B76]">
                      {log.targetPhone}
                      {dur ? ` • ${dur}` : ''}
                    </p>
                  </div>

                  <a
                    href={buildTelHref(log.targetPhone)}
                    onClick={() =>
                      onInitiateRealCall({
                        name: log.targetName,
                        relation: log.targetRelation,
                        phone: log.targetPhone,
                        role: log.targetRole,
                        channel: 'Phone Call',
                        skipDialTrigger: true,
                      })
                    }
                    title={`Call ${log.targetName} again`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white transition hover:bg-[#166534]"
                  >
                    <PhoneCall className="h-4 w-4" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
