import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  Save,
  Star,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { FamilyContact, Language, PatientProfile } from '../types';
import { UI_STRINGS } from '../data/translations';
import {
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
  isValidPhoneNumber,
} from '../utils/phone';

interface ContactsPanelProps {
  profile: PatientProfile;
  language: Language;
  onUpdatePatient: (updates: {
    patientName: string;
    patientPhone: string;
    patientAge?: string;
    patientNotes?: string;
  }) => void;
  onAddFamily: (contact: Omit<FamilyContact, 'id'>) => void;
  onUpdateFamily: (id: string, updates: Partial<FamilyContact>) => void;
  onDeleteFamily: (id: string) => void;
  onSetPrimaryFamily: (id: string) => void;
}

export const ContactsPanel: React.FC<ContactsPanelProps> = ({
  profile,
  language,
  onUpdatePatient,
  onAddFamily,
  onUpdateFamily,
  onDeleteFamily,
  onSetPrimaryFamily,
}) => {
  const ui = UI_STRINGS[language];

  // Patient edit state
  const [editingPatient, setEditingPatient] = useState(false);
  const [pName, setPName] = useState(profile.patientName);
  const [pPhone, setPPhone] = useState(profile.patientPhone);
  const [pAge, setPAge] = useState(profile.patientAge ?? '');
  const [pNotes, setPNotes] = useState(profile.patientNotes ?? '');
  const [pErr, setPErr] = useState('');

  // Family edit state
  const [editingFamId, setEditingFamId] = useState<string | null>(null);
  const [fDraft, setFDraft] = useState({ name: '', relation: '', phone: '' });
  const [fErr, setFErr] = useState('');

  // Add new family contact
  const [addingFam, setAddingFam] = useState(false);
  const [newFam, setNewFam] = useState({
    name: '',
    relation: 'Daughter',
    phone: '',
    isPrimary: false,
  });
  const [newFamErr, setNewFamErr] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyPhone = (key: string, phone: string) => {
    navigator.clipboard?.writeText(phone).catch(() => {});
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const openPatientEdit = () => {
    setPName(profile.patientName);
    setPPhone(profile.patientPhone);
    setPAge(profile.patientAge ?? '');
    setPNotes(profile.patientNotes ?? '');
    setPErr('');
    setEditingPatient(true);
  };

  const savePatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      setPErr('Please enter the patient name.');
      return;
    }
    if (!isValidPhoneNumber(pPhone)) {
      setPErr('Enter a valid phone number (7–15 digits).');
      return;
    }
    onUpdatePatient({
      patientName: pName.trim(),
      patientPhone: pPhone.trim(),
      patientAge: pAge.trim() || undefined,
      patientNotes: pNotes.trim() || undefined,
    });
    setEditingPatient(false);
  };

  const openFamilyEdit = (c: FamilyContact) => {
    setEditingFamId(c.id);
    setFDraft({ name: c.name, relation: c.relation, phone: c.phone });
    setFErr('');
  };

  const saveFamilyEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!fDraft.name.trim()) {
      setFErr('Enter contact name.');
      return;
    }
    if (!isValidPhoneNumber(fDraft.phone)) {
      setFErr('Enter a valid phone number (7–15 digits).');
      return;
    }
    onUpdateFamily(id, {
      name: fDraft.name.trim(),
      relation: fDraft.relation.trim() || 'Family',
      phone: fDraft.phone.trim(),
    });
    setEditingFamId(null);
  };

  const submitAddFamily = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFam.name.trim()) {
      setNewFamErr('Enter contact name.');
      return;
    }
    if (!isValidPhoneNumber(newFam.phone)) {
      setNewFamErr('Enter a valid phone number (7–15 digits).');
      return;
    }
    onAddFamily({
      name: newFam.name.trim(),
      relation: newFam.relation.trim() || 'Family',
      phone: newFam.phone.trim(),
      isPrimary: newFam.isPrimary,
    });
    setNewFam({ name: '', relation: 'Daughter', phone: '', isPrimary: false });
    setNewFamErr('');
    setAddingFam(false);
  };

  const patientCheckMsg = `Hi ${profile.patientName}, checking in from MediCare Companion about your medicines.`;
  const familyHelpMsg = `Hello, this is ${profile.patientName} via MediCare Companion. Please give me a call when you can.`;

  return (
    <section className="card-elevated overflow-hidden rounded-[1.75rem] border border-white/80">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#063B3F] via-[#0B5D60] to-[#0F766E] px-6 py-6 text-white sm:px-8">
        <div className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 rounded-full bg-[#2DD4BF]/20 blur-2xl" />
        <div className="relative">
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            Patient &amp; Family Contacts — Direct Phone, SMS &amp; WhatsApp
          </h2>
          <p className="mt-1 text-xs font-medium text-white/80 sm:text-sm">
            Change contacts anytime. The Primary Family Contact receives 5-minute missed-medicine alerts on both SMS &amp; WhatsApp.
          </p>
        </div>
      </div>

      {/* TWO-COLUMN LAYOUT: PATIENT CONTACT | FAMILY MEMBER CONTACT */}
      <div className="grid divide-y divide-[#E4EEEE] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* COLUMN 1: PATIENT DETAILS & CONTACT */}
        <div className="bg-[#FAFCFC] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#12262A] sm:text-lg">
                  {ui.patientColTitle}
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  Patient&rsquo;s direct phone number
                </p>
              </div>
            </div>

            {!editingPatient && (
              <button
                type="button"
                onClick={openPatientEdit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-xs font-extrabold text-[#084C52] transition hover:bg-[#E6F4F3] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{ui.changeContact}</span>
              </button>
            )}
          </div>

          {editingPatient ? (
            <form
              onSubmit={savePatient}
              className="space-y-3 rounded-2xl border-2 border-[#0D7377]/35 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                  Update Patient Contact
                </span>
                <button
                  type="button"
                  onClick={() => setEditingPatient(false)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                  Patient Name *
                </label>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#12262A]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                  Patient Phone Number *
                </label>
                <input
                  type="tel"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  placeholder="+91 98480 54321"
                  className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3.5 py-2.5 text-sm font-bold text-[#12262A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                    Age
                  </label>
                  <input
                    type="text"
                    value={pAge}
                    onChange={(e) => setPAge(e.target.value)}
                    placeholder="e.g. 68"
                    className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3 py-2 text-sm font-bold text-[#12262A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                    Note
                  </label>
                  <input
                    type="text"
                    value={pNotes}
                    onChange={(e) => setPNotes(e.target.value)}
                    placeholder="e.g. BP & Diabetes"
                    className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3 py-2 text-sm font-bold text-[#12262A]"
                  />
                </div>
              </div>

              {pErr && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {pErr}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] py-2.5 text-sm font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Patient</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPatient(false)}
                  className="rounded-xl border border-[#CBD9DC] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-br from-[#FFFDF7] to-white p-5">
              <h4 className="text-2xl font-extrabold text-[#12262A]">
                {profile.patientName}
              </h4>
              <p className="mt-0.5 text-xs font-semibold text-[#526D73]">
                {[
                  profile.patientAge ? `Age ${profile.patientAge}` : null,
                  profile.patientNotes,
                ]
                  .filter(Boolean)
                  .join(' • ') || 'Registered Patient'}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[#E6EEEE] bg-[#F6F9F9] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Phone className="h-5 w-5 text-[#0D7377]" />
                  <span className="text-lg font-extrabold text-[#12262A]">
                    {profile.patientPhone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyPhone('patient', profile.patientPhone)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#CBD9DC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#475569] cursor-pointer"
                >
                  {copiedId === 'patient' ? (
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

              <div className="mt-4 space-y-2.5">
                <a
                  href={buildTelHref(profile.patientPhone)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] py-3.5 text-base font-extrabold text-white shadow-xs transition hover:bg-[#15803D]"
                >
                  <PhoneCall className="h-5 w-5" />
                  <span>
                    {ui.callNow} • {profile.patientName.split(' ')[0]}
                  </span>
                </a>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={buildSmsHref(profile.patientPhone, patientCheckMsg)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#0D7377]/30 bg-[#E6F4F3] py-2.5 text-xs font-extrabold text-[#084C52] hover:bg-[#D2ECEA] sm:text-sm"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>{ui.sendSms}</span>
                  </a>
                  <a
                    href={buildWhatsAppHref(profile.patientPhone, patientCheckMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] py-2.5 text-xs font-extrabold text-[#166534] hover:bg-[#DCFCE7] sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{ui.sendWhatsApp}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* COLUMN 2: FAMILY MEMBER CONTACTS */}
        <div className="bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6F4F3] text-[#084C52]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#12262A] sm:text-lg">
                  {ui.familyColTitle} ({profile.familyContacts.length})
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  Receives 5-min missed alerts via SMS &amp; WhatsApp
                </p>
              </div>
            </div>

            {!addingFam && (
              <button
                type="button"
                onClick={() => {
                  setAddingFam(true);
                  setNewFamErr('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{ui.addFamily}</span>
              </button>
            )}
          </div>

          {addingFam && (
            <form
              onSubmit={submitAddFamily}
              className="mb-4 space-y-3 rounded-2xl border-2 border-[#0D7377]/35 bg-[#F2FAFA] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                  Add Family Contact
                </span>
                <button
                  type="button"
                  onClick={() => setAddingFam(false)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Contact Name *"
                  value={newFam.name}
                  onChange={(e) =>
                    setNewFam((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2.5 text-sm font-bold text-[#12262A]"
                />
                <input
                  type="text"
                  placeholder="Relation (Son, Daughter...)"
                  value={newFam.relation}
                  onChange={(e) =>
                    setNewFam((p) => ({ ...p, relation: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2.5 text-sm font-bold text-[#12262A]"
                />
              </div>

              <input
                type="tel"
                placeholder="Phone Number (e.g. +91 98480 12345) *"
                value={newFam.phone}
                onChange={(e) =>
                  setNewFam((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2.5 text-sm font-bold text-[#12262A]"
              />

              <label className="flex items-center gap-2 text-xs font-bold text-[#084C52] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFam.isPrimary}
                  onChange={(e) =>
                    setNewFam((p) => ({ ...p, isPrimary: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#0D7377]"
                />
                <span>Set as Primary Alert Contact</span>
              </label>

              {newFamErr && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {newFamErr}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] py-2.5 text-sm font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Contact</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddingFam(false)}
                  className="rounded-xl border border-[#CBD9DC] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3.5">
            {profile.familyContacts.map((contact) => {
              if (editingFamId === contact.id) {
                return (
                  <form
                    key={contact.id}
                    onSubmit={(e) => saveFamilyEdit(e, contact.id)}
                    className="space-y-3 rounded-2xl border-2 border-[#0D7377]/35 bg-[#F2FAFA] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                        Edit Family Contact
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingFamId(null)}
                        className="rounded-lg p-1 text-[#64748B] hover:bg-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={fDraft.name}
                        onChange={(e) =>
                          setFDraft((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Name"
                        className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-sm font-bold text-[#12262A]"
                      />
                      <input
                        type="text"
                        value={fDraft.relation}
                        onChange={(e) =>
                          setFDraft((p) => ({ ...p, relation: e.target.value }))
                        }
                        placeholder="Relation"
                        className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-sm font-bold text-[#12262A]"
                      />
                    </div>
                    <input
                      type="tel"
                      value={fDraft.phone}
                      onChange={(e) =>
                        setFDraft((p) => ({ ...p, phone: e.target.value }))
                      }
                      placeholder="+91 98480 12345"
                      className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-sm font-bold text-[#12262A]"
                    />
                    {fErr && (
                      <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                        {fErr}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] py-2 text-xs font-extrabold text-white cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Changes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFamId(null)}
                        className="rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-xs font-bold text-[#475569] cursor-pointer"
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
                  className={`rounded-2xl border-2 p-4 ${
                    contact.isPrimary
                      ? 'border-[#0D7377]/35 bg-[#F4FBFB]'
                      : 'border-[#E2ECEE] bg-[#FAFCFC]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-lg font-extrabold text-[#12262A]">
                          {contact.name}
                        </h4>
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
                    </div>

                    <div className="flex items-center gap-1">
                      {!contact.isPrimary && (
                        <button
                          type="button"
                          onClick={() => onSetPrimaryFamily(contact.id)}
                          className="rounded-lg border border-[#CBD9DC] bg-white px-2 py-1.5 text-[11px] font-bold text-[#475569] hover:border-[#0D7377] hover:text-[#084C52] cursor-pointer"
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyPhone(contact.id, contact.phone)}
                        title="Copy phone number"
                        className="rounded-lg border border-[#CBD9DC] bg-white p-1.5 text-[#475569] cursor-pointer"
                      >
                        {copiedId === contact.id ? (
                          <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openFamilyEdit(contact)}
                        title="Edit contact"
                        className="rounded-lg border border-[#CBD9DC] bg-white p-1.5 text-[#084C52] hover:bg-[#E6F4F3] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {profile.familyContacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteFamily(contact.id)}
                          title="Delete contact"
                          className="rounded-lg border border-[#CBD9DC] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <a
                      href={buildTelHref(contact.phone)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#084C52]"
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span>
                        {ui.callNow} • {contact.name.split(' ')[0]}
                      </span>
                    </a>
                    <a
                      href={buildSmsHref(contact.phone, familyHelpMsg)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D7377]/30 bg-white px-3 py-2.5 text-xs font-extrabold text-[#084C52] hover:bg-[#E6F4F3]"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>SMS</span>
                    </a>
                    <a
                      href={buildWhatsAppHref(contact.phone, familyHelpMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-3 py-2.5 text-xs font-extrabold text-[#166534] hover:bg-[#DCFCE7]"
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
    </section>
  );
};
