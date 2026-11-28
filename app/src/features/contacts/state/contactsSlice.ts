/**
 * Contacts Zustand store backed by local SQLite snapshots.
 */

import { create } from "zustand";
import { uuidv4 } from "@security/uuid";
import type { Contact, DuplicatePair } from "../mock";
import {
  deleteContactData,
  detectDuplicatePairs,
  dismissDuplicatePair,
  hydrateContactsData,
  saveContact,
} from "../services/contactsService";

interface ContactsState {
  contacts: Contact[];
  duplicatePairs: DuplicatePair[];

  // Actions
  hydrateContacts: () => void;
  getContactById: (id: string) => Contact | undefined;
  toggleStarred: (id: string) => void;
  addContact: (data: Omit<Contact, "id" | "linkedNotes" | "linkedDiaryEntries">) => string;
  updateContact: (id: string, updates: Partial<Contact>) => void;
  deleteContact: (id: string) => void;
  mergeDuplicates: (pairId: string, primaryId: string) => void;
  dismissDuplicate: (pairId: string) => void;
}

export const useContactsStore = create<ContactsState>((set, get) => ({
  contacts: [],
  duplicatePairs: [],

  hydrateContacts: () => {
    let data: { contacts: Contact[]; duplicatePairs: DuplicatePair[] };
    try {
      data = hydrateContactsData();
    } catch {
      data = { contacts: [], duplicatePairs: [] };
    }
    set(data);
  },

  getContactById: (id) => {
    return get().contacts.find((contact) => contact.id === id);
  },

  toggleStarred: (id) => {
    const updated = get().contacts.map((contact) =>
      contact.id === id ? { ...contact, starred: !contact.starred } : contact,
    );
    const target = updated.find((contact) => contact.id === id);
    if (target) saveContact(target);
    set({ contacts: updated, duplicatePairs: detectDuplicatePairs(updated) });
  },

  addContact: (data) => {
    const id = uuidv4();
    const newContact: Contact = {
      ...data,
      id,
      linkedNotes: [],
      linkedDiaryEntries: [],
    };
    saveContact(newContact);
    const contacts = [...get().contacts, newContact];
    set({ contacts, duplicatePairs: detectDuplicatePairs(contacts) });
    return id;
  },

  updateContact: (id, updates) => {
    const contacts = get().contacts.map((contact) =>
      contact.id === id ? { ...contact, ...updates } : contact,
    );
    const target = contacts.find((contact) => contact.id === id);
    if (target) saveContact(target);
    set({ contacts, duplicatePairs: detectDuplicatePairs(contacts) });
  },

  deleteContact: (id) => {
    deleteContactData(id);
    const contacts = get().contacts.filter((contact) => contact.id !== id);
    set({ contacts, duplicatePairs: detectDuplicatePairs(contacts) });
  },

  mergeDuplicates: (pairId, primaryId) => {
    const pair = get().duplicatePairs.find((candidate) => candidate.id === pairId);
    if (!pair) return;

    const primary = pair.contactA.id === primaryId ? pair.contactA : pair.contactB;
    const secondary = primary === pair.contactA ? pair.contactB : pair.contactA;

    const phoneMap = new Map<string, Contact["phones"][number]["label"]>();
    primary.phones.forEach((phone) => phoneMap.set(phone.number, phone.label));
    secondary.phones.forEach((phone) => {
      if (!phoneMap.has(phone.number)) phoneMap.set(phone.number, phone.label);
    });
    const mergedPhones = Array.from(phoneMap.entries()).map(([number, label]) => ({
      number,
      label,
    }));

    const emailMap = new Map<string, Contact["emails"][number]["label"]>();
    primary.emails.forEach((email) => emailMap.set(email.address.toLowerCase(), email.label));
    secondary.emails.forEach((email) => {
      if (!emailMap.has(email.address.toLowerCase())) {
        emailMap.set(email.address.toLowerCase(), email.label);
      }
    });
    const mergedEmails = Array.from(emailMap.entries()).map(([address, label]) => ({
      address,
      label,
    }));

    const mergedLabels = Array.from(new Set([...primary.labels, ...secondary.labels]));
    const mergedNotes = [primary.notes, secondary.notes]
      .filter((note): note is string => Boolean(note))
      .join("\n\n");

    const mergedContact: Contact = {
      ...primary,
      phones: mergedPhones,
      emails: mergedEmails,
      labels: mergedLabels,
      notes: mergedNotes || undefined,
      linkedNotes: [...primary.linkedNotes, ...secondary.linkedNotes],
      linkedDiaryEntries: [...primary.linkedDiaryEntries, ...secondary.linkedDiaryEntries],
    };

    saveContact(mergedContact);
    deleteContactData(secondary.id);

    const contacts = get()
      .contacts.filter((contact) => contact.id !== secondary.id)
      .map((contact) => (contact.id === primary.id ? mergedContact : contact));
    set({ contacts, duplicatePairs: detectDuplicatePairs(contacts) });
  },

  dismissDuplicate: (pairId) => {
    dismissDuplicatePair(pairId);
    set((state) => ({
      duplicatePairs: state.duplicatePairs.filter((pair) => pair.id !== pairId),
    }));
  },
}));

/** Named entry point for central post-bootstrap hydration. */
export const hydrateContacts = (): void => {
  useContactsStore.getState().hydrateContacts();
};

// The database may not be open at import time; central wiring calls this again.
try {
  hydrateContacts();
} catch {
  // Keep neutral empty state when local data is unavailable.
}
