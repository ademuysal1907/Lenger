// Lenger — Firebase tabanlı mesajlaşma uygulaması
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager,
  doc, getDoc, setDoc, updateDoc, addDoc, collection, query, where, orderBy, limit, limitToLast,
  onSnapshot, serverTimestamp, writeBatch, runTransaction, getDocs, arrayUnion, arrayRemove, deleteField, deleteDoc,
} from 'firebase/firestore';
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Camera, MediaTypeSelection } from '@capacitor/camera';
import { LocalNotifications } from '@capacitor/local-notifications';
import { firebaseConfig } from './firebase-config.js';

const VERSION = '1.9';
const NATIVE = Capacitor.isNativePlatform();
const ANCHOR = 'M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z'; // logo: yaprak

// ---------- küçük yardımcılar ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === 'number' ? t : 0);
const icon = (name) => `<svg class="ic" viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;
const ICONS = {
  anchor: ANCHOR,
  back: 'M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z',
  send: 'M2,21L23,12L2,3V10L17,12L2,14V21Z',
  plus: 'M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z',
  attach: 'M16.5,6V17.5A4,4 0 0,1 12.5,21.5A4,4 0 0,1 8.5,17.5V5A2.5,2.5 0 0,1 11,2.5A2.5,2.5 0 0,1 13.5,5V15.5A1,1 0 0,1 12.5,16.5A1,1 0 0,1 11.5,15.5V6H10V15.5A2.5,2.5 0 0,0 12.5,18A2.5,2.5 0 0,0 15,15.5V5A4,4 0 0,0 11,1A4,4 0 0,0 7,5V17.5A5.5,5.5 0 0,0 12.5,23A5.5,5.5 0 0,0 18,17.5V6H16.5Z',
  cog: 'M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z',
  group: 'M16,13C15.71,13 15.38,13 15.03,13.05C16.19,13.89 17,15 17,16.5V19H23V16.5C23,14.17 18.33,13 16,13M8,13C5.67,13 1,14.17 1,16.5V19H15V16.5C15,14.17 10.33,13 8,13M8,11A3,3 0 0,0 11,8A3,3 0 0,0 8,5A3,3 0 0,0 5,8A3,3 0 0,0 8,11M16,11A3,3 0 0,0 19,8A3,3 0 0,0 16,5A3,3 0 0,0 13,8A3,3 0 0,0 16,11Z',
  search: 'M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z',
  camera: 'M4,4H7L9,2H15L17,4H20A2,2 0 0,1 22,6V18A2,2 0 0,1 20,20H4A2,2 0 0,1 2,18V6A2,2 0 0,1 4,4M12,7A5,5 0 0,0 7,12A5,5 0 0,0 12,17A5,5 0 0,0 17,12A5,5 0 0,0 12,7M12,9A3,3 0 0,1 15,12A3,3 0 0,1 12,15A3,3 0 0,1 9,12A3,3 0 0,1 12,9Z',
  image: 'M8.5,13.5L11,16.5L14.5,12L19,18H5M21,19V5C21,3.89 20.1,3 19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19Z',
  check: 'M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z',
  close: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
  chat: 'M20,2H4A2,2 0 0,0 2,4V22L6,18H20A2,2 0 0,0 22,16V4A2,2 0 0,0 20,2Z',
  info: 'M13,9H11V7H13M13,17H11V11H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z',
  clock: 'M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z',
  mic: 'M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 12,14A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z',
  trash: 'M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z',
  edit: 'M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z',
  copy: 'M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z',
  play: 'M8,5.14V19.14L19,12.14L8,5.14Z',
  pause: 'M14,19H18V5H14M6,19H10V5H6V19Z',
  user: 'M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z',
  battery: 'M16.67,4H15V2H9V4H7.33A1.33,1.33 0 0,0 6,5.33V20.67C6,21.4 6.6,22 7.33,22H16.67A1.33,1.33 0 0,0 18,20.67V5.33C18,4.6 17.4,4 16.67,4Z',
  reply: 'M10,9V5L3,12L10,19V14.9C15,14.9 18.5,16.5 21,20C20,15 17,10 10,9Z',
  phone: 'M6.62,10.79C8.06,13.62 10.38,15.94 13.21,17.38L15.41,15.18C15.69,14.9 16.08,14.82 16.43,14.93C17.55,15.3 18.75,15.5 20,15.5A1,1 0 0,1 21,16.5V20A1,1 0 0,1 20,21A17,17 0 0,1 3,4A1,1 0 0,1 4,3H7.5A1,1 0 0,1 8.5,4C8.5,5.25 8.7,6.45 9.07,7.57C9.18,7.92 9.1,8.31 8.82,8.59L6.62,10.79Z',
  video: 'M17,10.5V7A1,1 0 0,0 16,6H4A1,1 0 0,0 3,7V17A1,1 0 0,0 4,18H16A1,1 0 0,0 17,17V13.5L21,17.5V6.5L17,10.5Z',
  videooff: 'M3.27,2L2,3.27L4.73,6H4A1,1 0 0,0 3,7V17A1,1 0 0,0 4,18H16C16.2,18 16.39,17.92 16.54,17.82L19.73,21L21,19.73M21,6.5L17,10.5V7A1,1 0 0,0 16,6H9.82L21,17.18V6.5Z',
  hangup: 'M12,9C10.4,9 8.85,9.25 7.4,9.72V12.82C7.4,13.22 7.17,13.56 6.84,13.72C5.86,14.21 4.97,14.84 4.17,15.57C4,15.75 3.75,15.86 3.5,15.86C3.2,15.86 2.95,15.74 2.77,15.56L0.29,13.08C0.11,12.9 0,12.65 0,12.38C0,12.1 0.11,11.85 0.29,11.67C3.34,8.77 7.46,7 12,7C16.54,7 20.66,8.77 23.71,11.67C23.89,11.85 24,12.1 24,12.38C24,12.65 23.89,12.9 23.71,13.08L21.23,15.56C21.05,15.74 20.8,15.86 20.5,15.86C20.25,15.86 20,15.75 19.82,15.57C19.03,14.84 18.14,14.21 17.16,13.72C16.83,13.56 16.6,13.22 16.6,12.82V9.72C15.15,9.25 13.6,9 12,9Z',
  micoff: 'M19,11C19,12.19 18.66,13.3 18.1,14.28L16.87,13.05C17.14,12.43 17.3,11.74 17.3,11H19M15,11.16L9,5.18V5A3,3 0 0,1 12,2A3,3 0 0,1 15,5V11L15,11.16M4.27,3L21,19.73L19.73,21L15.54,16.81C14.77,17.27 13.91,17.58 13,17.72V21H11V17.72C7.72,17.23 5,14.41 5,11H6.7C6.7,14 9.24,16.1 12,16.1C12.81,16.1 13.6,15.91 14.31,15.58L12.65,13.92L12,14A3,3 0 0,1 9,11V10.28L3,4.27L4.27,3Z',
  speaker: 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z',
  flip: 'M20,5H17L15,3H9L7,5H4A2,2 0 0,0 2,7V19A2,2 0 0,0 4,21H20A2,2 0 0,0 22,19V7A2,2 0 0,0 20,5M12,18A5,5 0 0,1 7,13H9L6.5,10.5L4,13H6A6,6 0 0,0 12,19A6,6 0 0,0 15.65,17.76L14.94,17.05A5,5 0 0,1 12,18M17.5,15.5L20,13H18A6,6 0 0,0 12,7A6,6 0 0,0 8.35,8.24L9.06,8.95A5,5 0 0,1 12,8A5,5 0 0,1 17,13H15L17.5,15.5Z',
  up: 'M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z',
  download: 'M5,20H19V18H5M19,9H15V3H9V9H5L12,16L19,9Z',
  eye: 'M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z',
  text: 'M18.5,4L19.66,8.35L18.7,8.61C18.25,7.74 17.79,6.87 17.26,6.43C16.73,6 16.11,6 15.5,6H13V16.5C13,17 13,17.5 13.33,17.75C13.67,18 14.33,18 15,18V19H9V18C9.67,18 10.33,18 10.67,17.75C11,17.5 11,17 11,16.5V6H8.5C7.89,6 7.27,6 6.74,6.43C6.21,6.87 5.75,7.74 5.3,8.61L4.34,8.35L5.5,4H18.5Z',
  groupadd: 'M17,13V15H15V17H13V15H11V13H13V11H15V13M8,13C5.67,13 1,14.17 1,16.5V19H10V16.5C10,15.5 10.5,14.6 11.3,13.9C10.1,13.3 9,13 8,13M8,11A3,3 0 0,0 11,8A3,3 0 0,0 8,5A3,3 0 0,0 5,8A3,3 0 0,0 8,11M16,11A3,3 0 0,0 19,8A3,3 0 0,0 16,5A3,3 0 0,0 13,8A3,3 0 0,0 16,11Z',
  pin: 'M16,12V4H17V2H7V4H8V12L6,14V16H11.2V22H12.8V16H18V14L16,12Z',
  belloff: 'M20.84,22.73L18.11,20H3V19L5,17V11C5,9.86 5.29,8.73 5.83,7.72L1.11,3L2.39,1.73L22.11,21.46L20.84,22.73M19,15.8V11C19,7.9 16.97,5.17 14,4.29C14,4.19 14,4.1 14,4A2,2 0 0,0 12,2A2,2 0 0,0 10,4C10,4.1 10,4.19 10,4.29C9.39,4.47 8.8,4.74 8.26,5.09L19,15.8M12,23A2,2 0 0,0 14,21H10A2,2 0 0,0 12,23Z',
  block: 'M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12C4,13.85 4.63,15.55 5.68,16.91L16.91,5.68C15.55,4.63 13.85,4 12,4M12,20A8,8 0 0,0 20,12C20,10.15 19.37,8.45 18.32,7.09L7.09,18.32C8.45,19.37 10.15,20 12,20Z',
  lock: 'M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.9,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z',
  down: 'M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z',
};
const PALETTE = ['#e0a84a', '#4aa3e0', '#58c48b', '#d9706c', '#a07be0', '#e07bb4', '#4fc3c7', '#c7a04f'];
const colorFor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toLocaleUpperCase('tr-TR') || '').join('') || '?';
function avatar(name, seed, group = false, size = '', photo = null) {
  if (photo) return `<div class="av ${size}"><img src="${esc(photo)}" alt=""></div>`;
  return `<div class="av ${size}" style="background:${colorFor(seed || name)}">${group ? icon('group') : esc(initials(name))}</div>`;
}
const photoOf = (id) => S.users.get(id)?.photo || null;
const fmtDur = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
const pad = (n) => String(n).padStart(2, '0');
const fmtTime = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function fmtDay(t) {
  const d = new Date(t), now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = (day(now) - day(d)) / 864e5;
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Dün';
  if (diff < 7) return d.toLocaleDateString('tr-TR', { weekday: 'long' });
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
function fmtListTime(t) {
  if (!t) return '';
  const day = fmtDay(t);
  return day === 'Bugün' ? fmtTime(t) : day;
}
function linkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
}
function toast(msg, ms_ = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms_);
}
const AUTH_ERR = {
  'auth/invalid-credential': 'E-posta veya şifre hatalı.',
  'auth/wrong-password': 'E-posta veya şifre hatalı.',
  'auth/user-not-found': 'Bu e-postayla kayıtlı hesap yok.',
  'auth/email-already-in-use': 'Bu e-posta zaten kullanılıyor.',
  'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
  'auth/invalid-email': 'Geçersiz e-posta adresi.',
  'auth/network-request-failed': 'İnternet bağlantısı yok.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı, biraz sonra tekrar dene.',
  'auth/operation-not-allowed': 'Firebase konsolunda E-posta/Şifre girişi açılmamış.',
  'auth/configuration-not-found': 'Firebase konsolunda Authentication henüz açılmamış.',
  'permission-denied': 'İzin reddedildi (Firestore kurallarını kontrol et).',
  'unavailable': 'Sunucuya ulaşılamıyor, bağlantını kontrol et.',
};
const errText = (e) => AUTH_ERR[e?.code] || e?.message || String(e);

// ---------- renk temaları ----------
// p = önizleme renkleri: [arka plan, karşı balon, benim balonum, vurgu]
const TEMALAR = [
  { id: 'lacivert', ad: 'Lacivert', p: ['#0a1222', '#172339', '#1c5480', '#e0b45a'] },
  { id: 'orman', ad: 'Orman', p: ['#0b1710', '#15281c', '#1f6a3e', '#4fd17f'] },
  { id: 'gece', ad: 'Gece', p: ['#000000', '#1a1a1a', '#1f4f8a', '#4da3ff'] },
  { id: 'mor', ad: 'Mor', p: ['#140f22', '#231c3d', '#5b2f9a', '#c58bff'] },
  { id: 'gunbatimi', ad: 'Gün batımı', p: ['#1a0f0f', '#2c1a1a', '#8a3a2c', '#ff8a65'] },
  { id: 'acik', ad: 'Açık', p: ['#f3f5f8', '#ffffff', '#2fa864', '#1f9d55'], acik: true },
];
const temaAl = () => TEMALAR.find((t) => t.id === localStorage.getItem('lenger.tema')) || TEMALAR[0];
function temaUygula(t = temaAl()) {
  const html = document.documentElement;
  if (t.id === 'lacivert') html.removeAttribute('data-tema'); else html.setAttribute('data-tema', t.id);
  html.style.colorScheme = t.acik ? 'light' : 'dark';
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = t.acik ? 'light' : 'dark';
  if (NATIVE) SystemBars.setStyle({ style: t.acik ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
}
temaUygula();

// ---------- durum ----------
const S = {
  user: null, me: null,
  chats: new Map(), unsubChats: null, unsubMe: null, unsubMsgs: null,
  stack: [], openChat: null, msgs: [], msgsChat: null,
  fg: true, startedAt: Date.now(), notified: new Map(),
  users: new Map(), fetching: new Set(),
  registering: null, readMarkAt: 0,
  unsubOther: null, typingWriteAt: 0, pendingOpen: null, fullCache: new Map(), presenceT: null,
  replyTo: null, msgLimit: 200, search: null, delivMark: new Map(), unsubCalls: null, pendingCall: null, blocked: new Set(), unsubBlocks: null,
};
const uid = () => S.user?.uid;
const notifOn = () => localStorage.getItem('lenger.notif') !== '0';
const bgOn = () => NATIVE && notifOn() && localStorage.getItem('lenger.bg') !== '0';
const ArkaplanPlugin = registerPlugin('Arkaplan');

// ---------- Firebase ----------
const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
let auth, db;
if (configured) {
  const app = initializeApp(firebaseConfig);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager() }) });
  } catch {
    db = initializeFirestore(app, {});
  }
}

// ---------- yönlendirme ----------
const screen = () => $('#screen');
function go(route, params = {}, replace = false) {
  if (replace) S.stack.pop();
  S.stack.push({ route, params });
  render();
}
function reset(route, params = {}) { S.stack = [{ route, params }]; render(); }
function back() {
  if (KL.locked && !CALL) return false;
  if (closeOverlays()) return true;
  if (CALL) { if (NATIVE) App.minimizeApp(); return true; }
  if (S.stack.length > 1) { S.stack.pop(); render(); return true; }
  return false;
}
const cur = () => S.stack[S.stack.length - 1] || { route: 'loading', params: {} };

function render() {
  const { route, params } = cur();
  if (route !== 'chat') leaveChat();
  const el = screen();
  el.className = 'screen r-' + route;
  ({
    loading: renderLoading, setup: renderSetup, auth: renderAuth, profile: renderProfileSetup,
    list: renderList, chat: renderChat, settings: renderSettings, newchat: renderNewChat,
    newgroup: renderNewGroup, groupinfo: renderGroupInfo,
  }[route] || renderLoading)(el, params);
}

// ---------- ekranlar: giriş / kurulum ----------
function renderLoading(el) {
  el.innerHTML = `<div class="center"><div class="logo pulse">${icon('anchor')}</div></div>`;
}

function renderSetup(el) {
  el.innerHTML = `<div class="center pad">
    <div class="logo">${icon('anchor')}</div>
    <h1 class="brand">Lenger</h1>
    <p class="muted">Firebase ayarları henüz girilmemiş.<br><code>src/firebase-config.js</code> dosyasını doldurup uygulamayı yeniden derle.</p>
  </div>`;
}

function renderAuth(el, p) {
  const reg = p.mode === 'register';
  el.innerHTML = `<div class="authwrap">
    <div class="authhead"><div class="logo">${icon('anchor')}</div><h1 class="brand">Lenger</h1>
      <p class="muted">${reg ? 'Yeni hesap oluştur' : 'Hesabına giriş yap'}</p></div>
    <form id="af" class="form" autocomplete="on">
      ${reg ? `<label>Adın<input name="name" required maxlength="40" placeholder="Ad Soyad"></label>
      <label>Kullanıcı adı<input name="username" required maxlength="20" autocapitalize="none" placeholder="ornek_ad"></label>` : ''}
      <label>E-posta<input name="email" type="email" required autocapitalize="none" placeholder="sen@ornek.com"></label>
      <label>Şifre<input name="password" type="password" required minlength="6" placeholder="En az 6 karakter"></label>
      <div class="err" id="aerr"></div>
      <button class="btn primary" type="submit">${reg ? 'Kayıt ol' : 'Giriş yap'}</button>
    </form>
    <div class="authalt">
      ${reg ? `Zaten hesabın var mı? <a href="#" id="sw">Giriş yap</a>`
            : `Hesabın yok mu? <a href="#" id="sw">Kayıt ol</a><br><a href="#" id="forgot">Şifremi unuttum</a>`}
    </div></div>`;
  $('#sw').onclick = (e) => { e.preventDefault(); reset('auth', { mode: reg ? 'login' : 'register' }); };
  const forgot = $('#forgot');
  if (forgot) forgot.onclick = async (e) => {
    e.preventDefault();
    const email = $('#af').email.value.trim();
    if (!email) return ($('#aerr').textContent = 'Önce e-posta adresini yaz.');
    try { await sendPasswordResetEmail(auth, email); toast('Şifre sıfırlama e-postası gönderildi.'); }
    catch (er) { $('#aerr').textContent = errText(er); }
  };
  $('#af').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('button');
    $('#aerr').textContent = '';
    const email = f.email.value.trim(), pass = f.password.value;
    try {
      btn.disabled = true;
      if (reg) {
        const name = f.name.value.trim(), username = normUser(f.username.value);
        const bad = checkUser(username);
        if (bad) throw new Error(bad);
        S.registering = { name, username };
        await createUserWithEmailAndPassword(auth, email, pass);
      } else {
        await signInWithEmailAndPassword(auth, email, pass);
      }
    } catch (er) {
      S.registering = null;
      $('#aerr').textContent = errText(er);
      btn.disabled = false;
    }
  };
}

const normUser = (s) => String(s || '').trim().toLocaleLowerCase('tr-TR')
  .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/^@/, '');
const checkUser = (u) => (/^[a-z0-9_.]{3,20}$/.test(u) ? '' : 'Kullanıcı adı 3-20 karakter olmalı; yalnızca harf, rakam, _ ve . kullan.');

async function claimProfile(name, username) {
  const me = uid();
  await runTransaction(db, async (tx) => {
    const uref = doc(db, 'usernames', username);
    const snap = await tx.get(uref);
    if (snap.exists() && snap.data().uid !== me) throw new Error('Bu kullanıcı adı alınmış, başka bir tane dene.');
    tx.set(uref, { uid: me });
    tx.set(doc(db, 'users', me), {
      uid: me, name, nameLower: name.toLocaleLowerCase('tr-TR'), username,
      createdAt: serverTimestamp(),   // e-posta herkese açık profile yazılmaz
    });
  });
}

function renderProfileSetup(el, p) {
  el.innerHTML = `<div class="authwrap">
    <div class="authhead"><div class="logo">${icon('anchor')}</div><h1 class="brand">Profilini tamamla</h1>
      <p class="muted">Arkadaşların seni bu adla bulacak.</p></div>
    <form id="pf" class="form">
      <label>Adın<input name="name" required maxlength="40" value="${esc(p.name || '')}"></label>
      <label>Kullanıcı adı<input name="username" required maxlength="20" autocapitalize="none" value="${esc(p.username || '')}"></label>
      <div class="err" id="perr">${esc(p.error || '')}</div>
      <button class="btn primary" type="submit">Devam</button>
    </form>
    <div class="authalt"><a href="#" id="lo">Çıkış yap</a></div></div>`;
  $('#lo').onclick = (e) => { e.preventDefault(); logout(); };
  $('#pf').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('button');
    const name = f.name.value.trim(), username = normUser(f.username.value);
    const bad = checkUser(username);
    if (bad) return ($('#perr').textContent = bad);
    btn.disabled = true;
    try { await claimProfile(name, username); await startSession(); }
    catch (er) { $('#perr').textContent = errText(er); btn.disabled = false; }
  };
}

// ---------- oturum ----------
async function onAuth(user) {
  stopSession();
  S.user = user;
  if (!user) { reset('auth', { mode: 'login' }); return; }
  reset('loading');
  let snap;
  try { snap = await getDoc(doc(db, 'users', user.uid)); }
  catch (e) { toast(errText(e)); }
  if (snap?.exists()) return startSession();
  if (S.registering) {
    const { name, username } = S.registering;
    S.registering = null;
    try { await claimProfile(name, username); return startSession(); }
    catch (e) { return reset('profile', { name, username, error: errText(e) }); }
  }
  reset('profile', {});
}

async function startSession() {
  const me = uid();
  S.startedAt = Date.now();
  S.unsubMe = onSnapshot(doc(db, 'users', me), (s) => {
    const old = S.me;
    S.me = s.data() || S.me;
    if (S.me) S.users.set(me, S.me);
    // Eski sürümler e-postayı herkese açık profile yazıyordu: kaldır
    if (s.data()?.email !== undefined) updateDoc(doc(db, 'users', me), { email: deleteField() }).catch(() => {});
    if (cur().route === 'settings' && (old?.name !== S.me?.name || old?.photo !== S.me?.photo)) render();
  });
  const q = query(collection(db, 'chats'), where('members', 'array-contains', me));
  S.unsubChats = onSnapshot(q, (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { S.chats.delete(ch.doc.id); continue; }
      const c = { id: ch.doc.id, ...ch.doc.data({ serverTimestamps: 'estimate' }) };
      S.chats.set(c.id, c);
      if (!ch.doc.metadata.hasPendingWrites) { maybeNotify(c); markDelivered(c); }
    }
    onChatsChanged();
    if (S.pendingOpen && S.chats.has(S.pendingOpen)) { const id = S.pendingOpen; S.pendingOpen = null; openChat(id); }
  }, (e) => toast(errText(e)));
  reset('list');
  initNotifications().then(syncBackground);
  setPresence(true);
  checkPendingOpen();
  listenCalls();
  listenBlocks();
  loadIce().catch(() => {});
  clearTimeout(S.sweepT); clearInterval(S.sweepI);
  S.sweepT = setTimeout(sweepAll, 8000); S.sweepI = setInterval(sweepAll, 1800e3);
}

// Karşı tarafın mesajı bu cihaza ulaştı: "iletildi" (✓✓ gri) için zaman damgası bırak.
function markDelivered(c) {
  const lm = c.lastMessage;
  if (!lm || lm.senderId === uid() || lm.system) return;
  const t = ms(c.updatedAt);
  if (!t || ms(c.delivered?.[uid()]) >= t || ms(c.reads?.[uid()]) >= t) return;
  if ((S.delivMark.get(c.id) || 0) >= t) return;
  S.delivMark.set(c.id, t);
  updateDoc(doc(db, 'chats', c.id), { [`delivered.${uid()}`]: serverTimestamp() }).catch(() => {});
}

function stopSession() {
  S.unsubChats?.(); S.unsubMe?.(); S.unsubCalls?.(); leaveChat();
  S.unsubChats = S.unsubMe = S.unsubCalls = null;
  S.unsubBlocks?.(); S.unsubBlocks = null; S.blocked = new Set();
  clearTimeout(S.sweepT); clearInterval(S.sweepI);
  stopStatuses();
  S.delivMark.clear();
  if (CALL) endCall('ended');
  S.chats.clear(); S.me = null; S.notified.clear();
  clearInterval(S.presenceT); S.presenceT = null;
}

// ---------- çevrimiçi durumu ----------
function setPresence(online) {
  if (!uid() || !db) return;
  clearInterval(S.presenceT); S.presenceT = null;
  updateDoc(doc(db, 'users', uid()), { online, lastSeen: serverTimestamp() }).catch(() => {});
  if (online) S.presenceT = setInterval(() => { if (S.fg && uid()) updateDoc(doc(db, 'users', uid()), { online: true, lastSeen: serverTimestamp() }).catch(() => {}); }, 60000);
}
function presenceText(u) {
  if (!u) return '';
  const seen = ms(u.lastSeen);
  if (u.online && Date.now() - seen < 150000) return 'çevrimiçi';
  if (!seen) return '@' + (u.username || '');
  const day = fmtDay(seen);
  return `son görülme ${day === 'Bugün' ? 'bugün' : day === 'Dün' ? 'dün' : day} ${fmtTime(seen)}`;
}

// ---------- arka plan bildirim servisi ----------
async function syncBackground() {
  if (!NATIVE || !S.user) return;
  try {
    if (bgOn()) {
      await ArkaplanPlugin.baslat({ uid: uid(), refreshToken: S.user.refreshToken, apiKey: firebaseConfig.apiKey, projectId: firebaseConfig.projectId });
      await syncNativePrefs();
    } else await ArkaplanPlugin.durdur({ cikis: false });
  } catch (e) { console.log('[Lenger] arka plan servisi', e); }
  if (bgOn() && !localStorage.getItem('lenger.pilSoruldu')) {
    localStorage.setItem('lenger.pilSoruldu', '1');
    try { if (!(await ArkaplanPlugin.pilDurum()).serbest) askBattery(); } catch { /* yoksay */ }
  }
}
function askBattery() {
  openSheet(`<div class="sheettitle">Uygulama kapalıyken de bildirim</div>
    <p class="updnotes">Telefon kilitliyken mesajların gecikmeden gelmesi için Lenger'in pil kısıtlamasını kaldırman gerekiyor.
    Açılan pencerede <b>İzin ver</b>'e dokun.</p>
    <div class="sbtns"><button class="btn ghost" id="cno">Sonra</button><button class="btn primary" id="cok">Ayarla</button></div>`);
  $('#cno').onclick = closeOverlays;
  $('#cok').onclick = () => { closeOverlays(); ArkaplanPlugin.pilAyari().catch(() => {}); };
}
async function checkPendingOpen() {
  if (!NATIVE) return;
  try {
    const { chatId, callId, cevapla } = await ArkaplanPlugin.bekleyen();
    if (callId) { openIncomingById(callId, !!cevapla); return; }
    if (!chatId) return;
    if (S.chats.has(chatId)) openChat(chatId); else S.pendingOpen = chatId;
  } catch { /* yoksay */ }
}
async function logout() {
  try { await updateDoc(doc(db, 'users', uid()), { online: false, lastSeen: serverTimestamp() }); } catch { /* yoksay */ }
  if (NATIVE) await ArkaplanPlugin.durdur({ cikis: true }).catch(() => {});
  signOut(auth);
}

function onChatsChanged() {
  syncStatusSubs();
  const r = cur().route;
  if (r === 'list') renderChatList();
  else if (r === 'chat') {
    const id = cur().params.id;
    if (!S.chats.has(id)) { toast('Bu sohbetten çıkarıldın.'); reset('list'); return; }
    updateChatHeader(); renderTicks(); markRead();
  } else if (r === 'groupinfo') {
    if (!S.chats.has(cur().params.id)) reset('list'); else render();
  }
}

// ---------- kullanıcı önbelleği ----------
async function fetchUser(id) {
  if (!id || S.users.has(id) || S.fetching.has(id)) return;
  S.fetching.add(id);
  try {
    const s = await getDoc(doc(db, 'users', id));
    if (s.exists()) { S.users.set(id, s.data()); onChatsChanged(); if (cur().route === 'chat') renderMessages(); }
  } catch { /* yoksay */ } finally { S.fetching.delete(id); }
}
function userName(id, fallback) {
  const u = S.users.get(id);
  if (u) return u.name;
  fetchUser(id);
  return fallback || '…';
}
const otherOf = (c) => c.members.find((m) => m !== uid()) || uid();
const chatTitle = (c) => (c.type === 'group' ? c.name || 'Grup' : userName(otherOf(c), c.names?.[otherOf(c)]));
const isUnread = (c) => !!c.lastMessage && !isExpired(c.lastMessage) && c.lastMessage.senderId !== uid() && ms(c.updatedAt) > ms(c.reads?.[uid()]);
const typingIn = (c) => Object.entries(c.typing || {}).filter(([k, v]) => k !== uid() && c.members.includes(k) && Date.now() - ms(v) < 7000).map(([k]) => k);
function previewText(lm) {
  if (isExpired(lm)) return '⏱ Süresi dolan mesaj';
  if (lm.type === 'image') return '📷 Fotoğraf';
  if (lm.type === 'video') return '🎬 Video';
  if (lm.type === 'audio') return '🎤 Sesli mesaj';
  if (lm.type === 'deleted') return '🚫 Bu mesaj silindi';
  if (lm.type === 'call') return lm.text || '📞 Arama';
  return lm.text || '';
}
// Benim son mesajımın durumu (sohbet listesinde ve mesajlarda ✓ / ✓✓ / mavi ✓✓)
function stateAt(c, t) {
  const others = c.members.filter((x) => x !== uid());
  if (!others.length) return 'read';
  if (others.every((o) => ms(c.reads?.[o]) >= t)) return 'read';
  if (others.every((o) => Math.max(ms(c.reads?.[o]), ms(c.delivered?.[o])) >= t)) return 'delivered';
  return 'sent';
}

// ---------- sohbet tercihleri: sabitleme ve sessize alma (yalnızca bu telefonda) ----------
const prefs = () => { let p = {}; try { p = JSON.parse(localStorage.getItem('lenger.ayar.' + uid()) || '{}'); } catch { /* bozuk kayıt */ } return { pin: p.pin || [], mute: p.mute || {} }; };
const savePrefs = (p) => { localStorage.setItem('lenger.ayar.' + uid(), JSON.stringify(p)); syncNativePrefs(); if (cur().route === 'list') renderChatList(); };
const isPinned = (id) => prefs().pin.includes(id);
const isMuted = (id) => { const u = prefs().mute[id]; return u === -1 || u > Date.now(); };
const previewOn = () => localStorage.getItem('lenger.onizleme') !== '0';
// Arka plan servisi de sessiz sohbetleri ve önizleme tercihini bilsin
function syncNativePrefs() {
  if (NATIVE && uid()) return ArkaplanPlugin.ayarla({ sessiz: JSON.stringify(prefs().mute), gizli: !previewOn() }).catch(() => {});
}
function togglePin(id) {
  const p = prefs();
  p.pin = p.pin.includes(id) ? p.pin.filter((x) => x !== id) : [...p.pin, id];
  savePrefs(p);
  toast(p.pin.includes(id) ? 'Sohbet sabitlendi.' : 'Sabitleme kaldırıldı.');
}
function setMute(id, until) {
  const p = prefs();
  if (until) p.mute[id] = until; else delete p.mute[id];
  savePrefs(p);
  toast(until ? 'Sohbet sessize alındı.' : 'Sohbetin sesi açıldı.');
  if (cur().route === 'groupinfo') render();
}
function muteSheet(id) {
  if (isMuted(id)) { closeOverlays(); setMute(id, 0); return; }
  const H = 3600e3;
  openSheet(`<div class="sheettitle">Bildirimleri sessize al</div>${[['8 saat', 8 * H], ['1 hafta', 168 * H], ['Her zaman', -1]]
    .map(([ad, v]) => `<button class="sitem" data-m="${v}">${icon('belloff')}<span>${ad}</span></button>`).join('')}`);
  $$('#sheet [data-m]').forEach((b) => (b.onclick = () => { const v = Number(b.dataset.m); closeOverlays(); setMute(id, v < 0 ? -1 : Date.now() + v); }));
}

// Sohbet seçenekleri: listede uzun basınca, kişi kartında ve grup bilgisinde
const canSetTtl = (c) => c.type !== 'group' || (c.admins || []).includes(uid());
function chatOptions(c, withPin = true) {
  const o = c.type === 'group' ? null : otherOf(c);
  return (withPin ? `<button class="sitem" data-op="pin">${icon('pin')}<span>${isPinned(c.id) ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}</span></button>` : '')
    + `<button class="sitem" data-op="mute">${icon('belloff')}<span>${isMuted(c.id) ? 'Sesini aç' : 'Sessize al'}</span></button>`
    + (canSetTtl(c) ? `<button class="sitem" data-op="ttl">${icon('clock')}<span>Kaybolan mesajlar: ${ttlText(c.ttl)}</span></button>` : '')
    + (o && o !== uid() ? blockButton(o) : '');
}
const blockButton = (o) => `<button class="sitem danger" data-op="block" data-o="${esc(o)}">${icon('block')}<span>${S.blocked.has(o) ? 'Engeli kaldır' : 'Engelle'}</span></button>`;
function bindChatOptions(root, c) {
  $$('[data-op]', root).forEach((b) => (b.onclick = () => {
    const op = b.dataset.op;
    if (op === 'pin') { closeOverlays(); togglePin(c.id); }
    else if (op === 'mute') muteSheet(c.id);
    else if (op === 'ttl') ttlSheet(c.id);
    else toggleBlock(b.dataset.o);
  }));
}
function chatMenu(id) {
  const c = S.chats.get(id); if (!c) return;
  openSheet(`<div class="sheettitle">${esc(chatTitle(c))}</div>${chatOptions(c)}`);
  bindChatOptions($('#sheet'), c);
}

// ---------- engelleme: blocks/{ben}_{kişi} (firestore.rules mesajı, aramayı ve durumu sunucuda keser) ----------
function listenBlocks() {
  S.unsubBlocks = onSnapshot(query(collection(db, 'blocks'), where('by', '==', uid())), (snap) => {
    S.blocked = new Set(snap.docs.map((d) => d.data().target));
    syncStatusSubs(); updateBlockBar();
  }, (e) => console.log('[Lenger] engel listesi', e?.code));
}
async function toggleBlock(o) {
  const ad = userName(o), on = !S.blocked.has(o);
  closeOverlays();
  if (on && !(await confirmSheet(`${ad} engellensin mi? Sana mesaj gönderemez, seni arayamaz ve durumlarını göremez. Ortak gruplar etkilenmez.`, 'Engelle'))) return;
  const ref = doc(db, 'blocks', `${uid()}_${o}`);
  try {
    if (on) await setDoc(ref, { by: uid(), target: o, at: serverTimestamp() }); else await deleteDoc(ref);
    toast(on ? `${ad} engellendi.` : `${ad} için engel kaldırıldı.`);
  } catch (e) { toast((on ? 'Engellenemedi: ' : 'Engel kaldırılamadı: ') + errText(e), 4000); }
}
function updateBlockBar() {
  if (cur().route !== 'chat') return;
  const c = S.chats.get(cur().params.id), b = $('#bbar'); if (!c || !b) return;
  const o = c.type === 'group' ? null : otherOf(c), on = !!o && S.blocked.has(o);
  screen().classList.toggle('engelli', on);
  b.innerHTML = on ? `<span>Bu kişiyi engelledin.</span><button class="btn ghost small" id="unb">Engeli kaldır</button>` : '';
  if (on) $('#unb').onclick = () => toggleBlock(o);
}
function blockedSheet() {
  const l = [...S.blocked];
  openSheet(`<div class="sheettitle">Engellenen kişiler</div>${l.length ? l.map((o) => `<div class="row">${avatar(userName(o), o, false, 'sm', photoOf(o))}
    <div class="rbody"><div class="rname">${esc(userName(o))}</div></div><button class="btn ghost small" style="margin:0" data-o="${esc(o)}">Kaldır</button></div>`).join('')
    : '<p class="hint">Engellediğin kimse yok. Engellemek için sohbete uzun bas.</p>'}`);
  $$('#sheet [data-o]').forEach((b) => (b.onclick = () => toggleBlock(b.dataset.o)));
}

// ---------- kaybolan mesajlar ----------
// chats.ttl (saniye, 0 = kapalı). Mesaja exp (ms) yazılır; süresi dolunca gizlenir ve üyelerden birinin uygulaması sunucudan siler.
const TTLS = [[0, 'Kapalı'], [86400, '24 saat'], [604800, '7 gün'], [7776000, '90 gün']];
const ttlText = (t) => (TTLS.find(([v]) => v === (t || 0)) || TTLS[0])[1];
const isExpired = (m) => !!m?.exp && m.exp <= Date.now();
const newExp = (chatId) => { const t = S.chats.get(chatId)?.ttl; return t ? { exp: Date.now() + t * 1000 } : {}; };
function ttlSheet(id) {
  const c = S.chats.get(id); if (!c) return;
  openSheet(`<div class="sheettitle">Kaybolan mesajlar</div>
    <p class="muted shint">Bundan sonra yazılan mesajlar seçtiğin süre dolunca herkesten silinir. Galeriye kaydedilenler ve ekran görüntüleri silinmez.</p>
    ${TTLS.map(([v, ad]) => `<button class="sitem" data-t="${v}">${icon((c.ttl || 0) === v ? 'check' : 'clock')}<span>${ad}</span></button>`).join('')}`);
  $$('#sheet [data-t]').forEach((b) => (b.onclick = async () => {
    const v = Number(b.dataset.t);
    closeOverlays();
    if (v === (c.ttl || 0)) return;
    try {
      const bt = writeBatch(db);
      bt.update(doc(db, 'chats', id), { ttl: v });
      bt.set(doc(collection(db, 'chats', id, 'messages')), { type: 'system', senderId: uid(), at: serverTimestamp(),
        text: v ? `${S.me?.name} kaybolan mesajları açtı: ${ttlText(v)}` : `${S.me?.name} kaybolan mesajları kapattı` });
      await bt.commit();
      toast(v ? `Kaybolan mesajlar: ${ttlText(v)}` : 'Kaybolan mesajlar kapatıldı.');
    } catch (e) { toast('Ayarlanamadı: ' + errText(e), 4000); }
  }));
}
const swept = new Set();
async function sweepMsgs(chatId, list) {
  for (const m of list) {
    if (swept.has(m.id) || m.pending) continue;
    swept.add(m.id);
    for (let i = 0; i < (m.parts || 0); i++) await deleteDoc(doc(db, 'chats', chatId, 'parts', `${m.full}_${i}`)).catch(() => {});
    await deleteDoc(doc(db, 'chats', chatId, 'messages', m.id)).catch(() => {});   // karşı taraf silmiş olabilir
  }
}
async function sweepAll() {
  if (!uid()) return;
  for (const c of [...S.chats.values()]) {
    if (c.ttl === undefined) continue;   // hiç açılmamış
    try {
      const snap = await getDocs(query(collection(db, 'chats', c.id, 'messages'), where('exp', '<=', Date.now()), limit(50)));
      await sweepMsgs(c.id, snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      const lm = S.chats.get(c.id)?.lastMessage;
      if (isExpired(lm) && lm.senderId === uid() && lm.type !== 'deleted') await updateDoc(doc(db, 'chats', c.id), { 'lastMessage.type': 'deleted', 'lastMessage.text': '' });
    } catch { /* çevrimdışı */ }
  }
}

// ---------- uygulama kilidi: telefonun parmak izi / yüz / PIN'i ----------
const KilitPlugin = registerPlugin('Kilit');
const KL = { locked: false, busy: false, awayAt: 0, endedAt: 0 };
const KILIT = [[-1, 'Kapalı'], [0, 'Hemen'], [60, '1 dakika sonra'], [300, '5 dakika sonra']];
const kilitSure = () => (NATIVE ? Number(localStorage.getItem('lenger.kilit') ?? -1) : -1);
function kilitle() {
  if (KL.locked || kilitSure() < 0) return;
  KL.locked = true;
  document.activeElement?.blur?.();
  let el = $('#kilit');
  if (!el) { el = document.createElement('div'); el.id = 'kilit'; document.body.appendChild(el); }
  el.innerHTML = `<div class="logo">${icon('anchor')}</div><div class="kt">Lenger kilitli</div><button class="btn primary" id="kac">Kilidi aç</button>`;
  el.classList.add('show');
  $('#kac').onclick = kilitAc;
}
async function dogrula() {
  KL.busy = true;
  try { return await KilitPlugin.dogrula({ baslik: 'Lenger', alt: 'Devam etmek için kimliğini doğrula' }); }
  finally { KL.busy = false; KL.awayAt = 0; KL.endedAt = Date.now(); }
}
async function kilitAc() {
  if (!KL.locked || KL.busy) return;
  let r;
  try { r = await dogrula(); } catch { return; }
  if (r?.yok) { localStorage.setItem('lenger.kilit', '-1'); KilitPlugin.gizle({ acik: false }).catch(() => {}); toast('Telefonda ekran kilidi olmadığı için uygulama kilidi kapatıldı.', 5000); }
  KL.locked = false;
  $('#kilit').classList.remove('show');
  markRead();
}
function kilitDurum(isActive) {
  const s = kilitSure(); if (s < 0) return;
  if (!isActive) { if (!KL.busy && !KL.locked) { KL.awayAt = Date.now(); if (s === 0) kilitle(); } return; }
  if (KL.awayAt && !KL.busy && Date.now() - KL.awayAt >= s * 1000) kilitle();
  KL.awayAt = 0;
  if (KL.locked && !CALL && Date.now() - KL.endedAt > 1200) kilitAc();
}
function kilitSheet() {
  openSheet(`<div class="sheettitle">Uygulama kilidi</div>
    <p class="muted shint">Lenger'den çıkınca ne zaman kilitlensin? Açmak için telefonun parmak izi, yüz tanıma ya da ekran kilidi kullanılır.</p>
    ${KILIT.map(([v, ad]) => `<button class="sitem" data-k="${v}">${icon(kilitSure() === v ? 'check' : 'lock')}<span>${ad}</span></button>`).join('')}`);
  $$('#sheet [data-k]').forEach((b) => (b.onclick = async () => {
    const v = Number(b.dataset.k);
    closeOverlays();
    if (v === kilitSure()) return;
    let r;
    try { r = await dogrula(); } catch { toast('Doğrulanamadı, ayar değişmedi.'); return; }
    if (r?.yok && v >= 0) { toast('Önce telefonun ayarlarından ekran kilidi (PIN, desen ya da parmak izi) kur.', 5000); return; }
    localStorage.setItem('lenger.kilit', String(v));
    KilitPlugin.gizle({ acik: v >= 0 }).catch(() => {});
    const st = $('#kilst'); if (st) st.textContent = KILIT.find(([x]) => x === v)[1];
    toast(v < 0 ? 'Uygulama kilidi kapatıldı.' : 'Uygulama kilidi açıldı.');
  }));
}

// ---------- sohbet listesi ----------
function renderList(el) {
  el.innerHTML = `
    <header class="bar">
      <div class="brandrow"><span class="mini-logo">${icon('anchor')}</span><span class="brand">Lenger</span></div>
      <button class="ibtn" id="toGroup" aria-label="Yeni grup">${icon('groupadd')}</button>
      <button class="ibtn" id="toSettings" aria-label="Ayarlar">${icon('cog')}</button>
    </header>
    <div class="stories" id="stories"></div>
    <div class="searchbox">${icon('search')}<input id="flt" placeholder="Sohbetlerde ara"></div>
    <div class="list" id="chatlist"></div>
    <button class="fab" id="fab" aria-label="Yeni sohbet">${icon('chat')}</button>`;
  $('#toSettings').onclick = () => go('settings');
  $('#toGroup').onclick = () => go('newgroup');
  $('#fab').onclick = () => go('newchat');
  $('#flt').oninput = renderChatList;
  renderStories();
  renderChatList();
}

function renderChatList() {
  const box = $('#chatlist'); if (!box) return;
  const f = ($('#flt')?.value || '').toLocaleLowerCase('tr-TR');
  const pins = prefs().pin;
  const chats = [...S.chats.values()]
    .sort((a, b) => (pins.includes(b.id) - pins.includes(a.id)) || ms(b.updatedAt) - ms(a.updatedAt))
    .filter((c) => !f || chatTitle(c).toLocaleLowerCase('tr-TR').includes(f)
      || (c.lastMessage?.text || '').toLocaleLowerCase('tr-TR').includes(f));
  if (!chats.length) {
    box.innerHTML = `<div class="empty">${icon('anchor')}<p>${f ? 'Eşleşen sohbet yok.' : 'Henüz sohbet yok.<br>Sağ alttaki düğmeyle birini bul ve yaz.'}</p></div>`;
    return;
  }
  box.innerHTML = chats.map((c) => {
    const title = chatTitle(c), lm = c.lastMessage, unread = isUnread(c);
    let prev = lm ? previewText(lm) : (c.type === 'group' ? 'Grup oluşturuldu' : 'Yeni sohbet');
    if (lm && c.type === 'group' && !lm.system) prev = `${lm.senderId === uid() ? 'Sen' : String(lm.senderName || userName(lm.senderId)).split(' ')[0]}: ${prev}`;
    else if (lm && lm.senderId === uid() && !lm.system) prev = `Sen: ${prev}`;
    const typers = typingIn(c);
    const myTick = lm && lm.senderId === uid() && !lm.system && lm.type !== 'deleted' ? tickHtml(stateAt(c, ms(c.updatedAt))) : '';
    const prevHtml = typers.length
      ? `<span class="rprev typing">${esc(c.type === 'group' ? `${typers.map((t) => userName(t).split(' ')[0]).join(', ')} yazıyor…` : 'yazıyor…')}</span>`
      : `<span class="rprev">${myTick}${esc(prev)}</span>`;
    return `<div class="row ${unread ? 'unread' : ''}" data-id="${esc(c.id)}">
      ${avatar(title, c.type === 'group' ? c.id : otherOf(c), c.type === 'group', '', c.type === 'group' ? null : photoOf(otherOf(c)))}
      <div class="rbody"><div class="rtop"><span class="rname">${esc(title)}</span><span class="rtime">${fmtListTime(ms(c.updatedAt))}</span></div>
      <div class="rbot">${prevHtml}${isMuted(c.id) ? `<span class="rmark">${icon('belloff')}</span>` : ''}${pins.includes(c.id) ? `<span class="rmark">${icon('pin')}</span>` : ''}${unread ? '<span class="dot"></span>' : ''}</div></div></div>`;
  }).join('');
  $$('.row', box).forEach((r) => {
    r.onclick = () => { if (Date.now() - (renderChatList.lp || 0) > 700) openChat(r.dataset.id); };
    attachLongPress(r, () => { renderChatList.lp = Date.now(); navigator.vibrate?.(15); chatMenu(r.dataset.id); });
  });
}

// ---------- sohbet ----------
function openChat(id) {
  if (cur().route === 'chat' && cur().params.id === id) return;
  if (cur().route !== 'list') S.stack = [{ route: 'list', params: {} }];
  go('chat', { id });
}

function leaveChat() {
  if (S.unsubMsgs) { S.unsubMsgs(); S.unsubMsgs = null; }
  if (S.unsubOther) { S.unsubOther(); S.unsubOther = null; }
  if (S.openChat) stopTyping(S.openChat);
  cancelRecording();
  stopAudio();
  S.openChat = null;
  S.replyTo = null; S.search = null; S.msgLimit = 200;
}

function stopTyping(chatId) {
  if (!S.typingWriteAt) return;
  S.typingWriteAt = 0;
  updateDoc(doc(db, 'chats', chatId), { [`typing.${uid()}`]: deleteField() }).catch(() => {});
}

function renderChat(el, { id }) {
  const c = S.chats.get(id);
  if (!c) { el.innerHTML = ''; setTimeout(() => reset('list')); return; }
  el.innerHTML = `
    <header class="bar chatbar">
      <button class="ibtn" id="bk" aria-label="Geri">${icon('back')}</button>
      <div class="chead" id="chead"></div>
      ${c.type !== 'group' ? `<button class="ibtn" id="cvid" aria-label="Görüntülü ara">${icon('video')}</button>
      <button class="ibtn" id="caud" aria-label="Sesli ara">${icon('phone')}</button>` : ''}
      <button class="ibtn" id="csrch" aria-label="Sohbette ara">${icon('search')}</button>
    </header>
    <header class="bar searchbar" id="sbar">
      <button class="ibtn" id="sbk" aria-label="Kapat">${icon('back')}</button>
      <input id="sq" placeholder="Bu sohbette ara" autocomplete="off">
      <span id="scnt"></span>
      <button class="ibtn" id="sup" aria-label="Önceki">${icon('up')}</button>
      <button class="ibtn" id="sdn" aria-label="Sonraki">${icon('down')}</button>
    </header>
    <div class="msgs" id="msgs"><div class="loadingmsgs">${icon('anchor')}</div></div>
    <div class="blockbar" id="bbar"></div>
    <div class="replybar" id="rbar"></div>
    <form class="composer" id="cmp">
      <button type="button" class="ibtn" id="att" aria-label="Fotoğraf">${icon('attach')}</button>
      <textarea id="txt" rows="1" placeholder="Mesaj yaz" maxlength="4000"></textarea>
      <button type="submit" class="sendbtn" id="snd" aria-label="Gönder">${icon('send')}</button>
      <button type="button" class="sendbtn" id="micb" aria-label="Sesli mesaj">${icon('mic')}</button>
    </form>
    <div class="recbar" id="recbar">
      <button type="button" class="ibtn" id="recx" aria-label="İptal">${icon('trash')}</button>
      <span class="recdot"></span><span id="rect">0:00</span><span class="rechint">Kaydediliyor…</span>
      <button type="button" class="sendbtn" id="recs" aria-label="Gönder">${icon('send')}</button>
    </div>`;
  $('#bk').onclick = back;
  $('#chead').onclick = () => { if (S.chats.get(id)?.type === 'group') go('groupinfo', { id }); else showUserSheet(otherOf(S.chats.get(id))); };
  const ta = $('#txt');
  const draftKey = 'lenger.draft.' + id;
  ta.value = sessionStorage.getItem(draftKey) || '';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
  const syncBtns = () => $('#cmp').classList.toggle('hastext', !!ta.value.trim());
  ta.oninput = () => {
    grow(); syncBtns(); sessionStorage.setItem(draftKey, ta.value);
    if (!ta.value.trim()) { stopTyping(id); return; }
    if (Date.now() - S.typingWriteAt > 3000) {
      S.typingWriteAt = Date.now();
      updateDoc(doc(db, 'chats', id), { [`typing.${uid()}`]: serverTimestamp() }).catch(() => {});
    }
  };
  grow(); syncBtns();
  $('#cmp').onsubmit = (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text) return;
    ta.value = ''; sessionStorage.removeItem(draftKey); grow(); syncBtns(); ta.focus();
    sendMessage(id, { type: 'text', text });
  };
  if ($('#caud')) {
    $('#caud').onclick = () => startCall(id, false);
    $('#cvid').onclick = () => startCall(id, true);
  }
  $('#csrch').onclick = openSearch;
  $('#sbk').onclick = closeSearch;
  $('#sq').oninput = () => { clearTimeout(openSearch.t); openSearch.t = setTimeout(runSearch, 200); };
  $('#sq').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); stepSearch(-1); } };
  $('#sup').onclick = () => stepSearch(-1);
  $('#sdn').onclick = () => stepSearch(1);
  $('#att').onclick = () => pickMedia(id);
  $('#micb').onclick = () => startRecording(id);
  $('#recx').onclick = cancelRecording;
  $('#recs').onclick = () => finishRecording(id);
  updateChatHeader();
  if (c.type !== 'group') {
    const other = otherOf(c);
    S.unsubOther = onSnapshot(doc(db, 'users', other), (s) => {
      if (s.exists()) { S.users.set(other, s.data()); updateChatHeader(); }
    }, () => {});
  }

  S.openChat = id;
  S.msgs = []; S.msgsChat = id;
  subscribeMsgs(id);
  renderReplyBar();
  updateBlockBar();
}

function subscribeMsgs(id, onFirst) {
  S.unsubMsgs?.();
  const q = query(collection(db, 'chats', id, 'messages'), orderBy('at'), limitToLast(S.msgLimit));
  let first = true;
  S.unsubMsgs = onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    const box = $('#msgs');
    const nearBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    const prevLast = S.msgs[S.msgs.length - 1]?.id;
    const all = snap.docs.map((d) => ({ id: d.id, pending: d.metadata.hasPendingWrites, ...d.data({ serverTimestamps: 'estimate' }) }));
    S.msgs = all.filter((m) => !isExpired(m));
    if (all.length > S.msgs.length) sweepMsgs(id, all.filter(isExpired));
    const top = box?.scrollTop;
    renderMessages();
    const last = S.msgs[S.msgs.length - 1];
    if (S.search && box) box.scrollTop = top;
    else if (nearBottom || (last && last.id !== prevLast && last.senderId === uid())) scrollBottom();
    markRead();
    if (first && onFirst) { first = false; onFirst(); } else first = false;
  }, (e) => toast(errText(e)));
}

// ---------- sohbette arama ----------
function openSearch() {
  S.search = { q: '', hits: [], i: -1, more: false };
  $('#screen').classList.add('searching');
  const inp = $('#sq'); inp.value = ''; $('#scnt').textContent = '';
  setTimeout(() => inp.focus(), 30);
}
function closeSearch() {
  S.search = null;
  $('#screen')?.classList.remove('searching');
  renderMessages();
  scrollBottom();
}
const norm = (s) => String(s || '').toLocaleLowerCase('tr-TR');
function runSearch() {
  if (!S.search) return;
  const q = norm($('#sq').value.trim());
  S.search.q = q;
  S.search.hits = q ? S.msgs.filter((m) => !m.deleted && m.type !== 'system' && norm(m.text).includes(q)).map((m) => m.id) : [];
  S.search.i = S.search.hits.length - 1;
  renderMessages();
  showHit();
}
function stepSearch(d) {
  const s = S.search; if (!s || !s.q) return;
  if (!s.hits.length) return;
  if (d < 0 && s.i === 0) { loadOlderForSearch(); return; }
  s.i = Math.max(0, Math.min(s.hits.length - 1, s.i + d));
  showHit();
}
function showHit() {
  const s = S.search, cnt = $('#scnt'); if (!s || !cnt) return;
  $$('.msg.hit').forEach((x) => x.classList.remove('hit'));
  if (!s.q) { cnt.textContent = ''; return; }
  if (!s.hits.length) {
    cnt.innerHTML = S.msgs.length >= S.msgLimit ? '<a href="#" id="sold">Eskilerde ara</a>' : 'Yok';
    const o = $('#sold'); if (o) o.onclick = (e) => { e.preventDefault(); loadOlderForSearch(); };
    return;
  }
  cnt.textContent = `${s.i + 1}/${s.hits.length}`;
  jumpTo(s.hits[s.i], 'hit');
}
function loadOlderForSearch() {
  if (S.msgs.length < S.msgLimit || S.msgLimit >= 3000) { toast('Daha eski mesaj yok.'); return; }
  const id = S.openChat, want = S.search?.hits[0];
  S.msgLimit = Math.min(3000, S.msgLimit * 4);
  toast('Eski mesajlar yükleniyor…', 1500);
  subscribeMsgs(id, () => {
    if (!S.search) return;
    runSearch();
    // önceki ilk sonucun bir öncesine geç
    const k = S.search.hits.indexOf(want);
    if (k > 0) { S.search.i = k - 1; showHit(); }
  });
}
function jumpTo(mid, cls = 'flash') {
  const el = document.querySelector(`.msg[data-mid="${CSS.escape(mid)}"]`);
  if (!el) { toast('Mesaj artık yüklü değil.'); return; }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add(cls);
  if (cls === 'flash') setTimeout(() => el.classList.remove('flash'), 1400);
}
const hiText = (text) => {
  const q = S.search?.q;
  const html = linkify(text);
  if (!q) return html;
  // yalnızca etiket dışındaki metni vurgula
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return html.replace(/(<[^>]+>)|([^<]+)/g, (all, tag, txt) => tag || txt.replace(rx, (x) => `<mark>${x}</mark>`));
};

// ---------- yanıtlama ----------
function setReply(m) {
  S.replyTo = m ? {
    id: m.id, senderId: m.senderId, senderName: m.senderName || userName(m.senderId),
    type: m.type, text: String(m.text || '').slice(0, 160), ...((m.type === 'image' || m.type === 'video') && m.image && m.image.length < 40000 ? { image: m.image } : {}),
  } : null;
  renderReplyBar();
  if (m) $('#txt')?.focus();
}
const replySnippet = (r) => (r.type === 'image' ? '📷 ' + (r.text || 'Fotoğraf') : r.type === 'video' ? '🎬 ' + (r.text || 'Video') : r.type === 'audio' ? '🎤 Sesli mesaj' : r.type === 'call' ? '📞 Arama' : r.text);
function renderReplyBar() {
  const b = $('#rbar'); if (!b) return;
  const r = S.replyTo;
  b.classList.toggle('show', !!r);
  if (!r) { b.innerHTML = ''; return; }
  b.innerHTML = `<div class="quote" style="--qc:${r.senderId === uid() ? 'var(--brass)' : colorFor(r.senderId)}">
      <div class="qname">${esc(r.senderId === uid() ? 'Sen' : userName(r.senderId, r.senderName))}</div>
      <div class="qtext">${esc(replySnippet(r))}</div></div>
    <button class="ibtn" id="rx" aria-label="Yanıtı iptal et">${icon('close')}</button>`;
  $('#rx').onclick = () => setReply(null);
}

// ---------- tepkiler ----------
const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
async function react(m, emoji) {
  const chatId = S.openChat; if (!chatId || !m) return;
  const mine = m.reactions?.[uid()];
  try {
    await updateDoc(doc(db, 'chats', chatId, 'messages', m.id), { [`reactions.${uid()}`]: mine === emoji ? deleteField() : emoji });
  } catch (e) { toast('Tepki verilemedi: ' + errText(e)); }
}
function reactionsHtml(m) {
  const r = m.reactions; if (!r) return '';
  const groups = new Map();
  for (const [u, e] of Object.entries(r)) { if (!groups.has(e)) groups.set(e, []); groups.get(e).push(u); }
  if (!groups.size) return '';
  return `<div class="reacts">${[...groups].map(([e, us]) => `<span class="rc ${us.includes(uid()) ? 'mine' : ''}">${e}${us.length > 1 ? `<b>${us.length}</b>` : ''}</span>`).join('')}</div>`;
}
function showReactions(m) {
  const r = Object.entries(m.reactions || {}); if (!r.length) return;
  openSheet(`<div class="sheettitle">Tepkiler</div>${r.map(([u, e]) => `<div class="row" ${u === uid() ? 'id="myr"' : ''}>${avatar(userName(u), u, false, 'sm', photoOf(u))}
    <div class="rbody"><div class="rname">${u === uid() ? 'Sen' : esc(userName(u))}</div>${u === uid() ? '<div class="rprev">Kaldırmak için dokun</div>' : ''}</div>
    <span class="bigemoji">${e}</span></div>`).join('')}`);
  const my = $('#myr'); if (my) my.onclick = () => { closeOverlays(); react(m, m.reactions[uid()]); };
}

function updateChatHeader() {
  const h = $('#chead'); if (!h) return;
  const c = S.chats.get(cur().params.id); if (!c) return;
  const title = chatTitle(c);
  let sub, live = false;
  const typers = typingIn(c);
  if (typers.length) {
    live = true;
    sub = c.type === 'group' ? `${typers.map((t) => userName(t, c.names?.[t]).split(' ')[0]).join(', ')} yazıyor…` : 'yazıyor…';
  } else if (c.type === 'group') sub = c.members.map((m) => (m === uid() ? 'Sen' : userName(m, c.names?.[m]).split(' ')[0])).join(', ');
  else { sub = presenceText(S.users.get(otherOf(c))); live = sub === 'çevrimiçi'; }
  h.innerHTML = `${avatar(title, c.type === 'group' ? c.id : otherOf(c), c.type === 'group', 'sm', c.type === 'group' ? null : photoOf(otherOf(c)))}
    <div class="chtext"><div class="chname">${esc(title)}</div><div class="chsub ${live ? 'live' : ''}">${esc(sub)}</div></div>`;
}

function scrollBottom() {
  const box = $('#msgs'); if (!box) return;
  requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}

function tickState(c, m) {
  if (m.senderId !== uid()) return '';
  if (m.pending) return 'pending';
  return stateAt(c, ms(m.at));
}
const tickHtml = (st) => (st === 'pending' ? `<span class="tick">${icon('clock')}</span>`
  : st ? `<span class="tick ${st}">${st === 'sent' ? '✓' : '✓✓'}</span>` : '');

function renderTicks() {
  const c = S.chats.get(S.openChat); if (!c) return;
  for (const m of S.msgs) {
    if (m.senderId !== uid()) continue;
    const el = document.querySelector(`[data-mid="${m.id}"] .tickwrap`);
    if (el) el.innerHTML = tickHtml(tickState(c, m));
  }
}

function renderMessages() {
  const box = $('#msgs'); if (!box) return;
  const c = S.chats.get(S.openChat); if (!c) return;
  if (!S.msgs.length) {
    box.innerHTML = `<div class="empty small">${icon('anchor')}<p>${c.type === 'group' ? 'Grubun ilk mesajını sen gönder.' : 'Merhaba de! 👋'}</p></div>`;
    return;
  }
  let html = '', lastDay = '', prevSender = null;
  for (const m of S.msgs) {
    const t = ms(m.at) || Date.now();
    const day = fmtDay(t);
    if (day !== lastDay) { html += `<div class="daysep"><span>${esc(day)}</span></div>`; lastDay = day; prevSender = null; }
    if (m.type === 'system') { html += `<div class="sysmsg">${esc(m.text)}</div>`; prevSender = null; continue; }
    const mine = m.senderId === uid();
    const first = m.senderId !== prevSender;
    prevSender = m.senderId;
    const nameTag = c.type === 'group' && !mine && first
      ? `<div class="sender" style="color:${colorFor(m.senderId)}">${esc(userName(m.senderId, m.senderName))}</div>` : '';
    let body;
    const r = m.replyTo && !m.deleted ? m.replyTo : null;
    const quote = r ? `<div class="quote inbub" data-jump="${esc(r.id)}" style="--qc:${r.senderId === uid() ? 'var(--brass)' : colorFor(r.senderId)}">
      ${r.image ? `<img src="${esc(r.image)}" alt="">` : ''}<div class="qname">${esc(r.senderId === uid() ? 'Sen' : userName(r.senderId, r.senderName))}${r.status ? ' · Durum' : ''}</div>
      <div class="qtext">${esc(replySnippet(r))}</div></div>` : '';
    if (m.deleted) body = `<div class="txt deleted">🚫 Bu mesaj silindi</div>`;
    else if (m.type === 'image') body = `<img class="photo" src="${esc(m.image)}" ${m.w ? `style="aspect-ratio:${m.w}/${m.h}"` : ''} alt="Fotoğraf">${m.text ? `<div class="txt">${hiText(m.text)}</div>` : ''}`;
    else if (m.type === 'video') body = `<div class="vidwrap"><img class="photo" src="${esc(m.image)}" ${m.w ? `style="aspect-ratio:${m.w}/${m.h}"` : ''} alt="Video">
      <span class="vplay">${icon('play')}</span><span class="vdur">${fmtDur(m.dur || 0)}</span></div>${m.text ? `<div class="txt">${hiText(m.text)}</div>` : ''}`;
    else if (m.type === 'audio') body = `<div class="aud" data-aud="${esc(m.id)}"><button class="aplay" type="button">${icon('play')}</button>
      <div class="abar"><div class="afill"></div></div><span class="adur">${fmtDur(m.dur || 0)}</span></div>`;
    else if (m.type === 'call') {
      const missed = m.status !== 'done';
      const who = mine ? (missed ? 'Cevapsız giden' : 'Giden') : (missed ? 'Cevapsız' : 'Gelen');
      body = `<div class="callmsg ${missed ? 'missed' : ''}" data-video="${m.video ? 1 : 0}">${icon(m.video ? 'video' : 'phone')}
        <div><div>${who} ${m.video ? 'görüntülü' : 'sesli'} arama</div><div class="cdur">${missed ? 'Tekrar aramak için dokun' : fmtDur(m.dur || 0)}</div></div></div>`;
    }
    else body = `<div class="txt">${hiText(m.text)}</div>`;
    const kind = m.deleted ? '' : m.type === 'image' || m.type === 'video' ? 'img' : m.type === 'audio' ? 'audio' : '';
    const reacts = m.deleted ? '' : reactionsHtml(m);
    html += `<div class="msg ${mine ? 'me' : 'them'} ${first ? 'first' : ''} ${kind} ${reacts ? 'hasreact' : ''}" data-mid="${esc(m.id)}">
      <div class="bub">${nameTag}${quote}${body}<div class="meta">${m.edited && !m.deleted ? '<span class="edited">düzenlendi</span>' : ''}${m.exp ? `<span class="mexp">${icon('clock')}</span>` : ''}${fmtTime(t)}<span class="tickwrap">${tickHtml(tickState(c, m))}</span></div>${reacts}</div></div>`;
  }
  box.innerHTML = html;
  const byId = new Map(S.msgs.map((m) => [m.id, m]));
  $$('.quote.inbub', box).forEach((q) => (q.onclick = (e) => {
    e.stopPropagation();
    const r = byId.get(q.closest('.msg').dataset.mid)?.replyTo;
    if (r?.status) openStatusById(r.senderId, r.id); else jumpTo(q.dataset.jump);
  }));
  $$('.reacts', box).forEach((rc) => (rc.onclick = (e) => { e.stopPropagation(); showReactions(byId.get(rc.closest('.msg').dataset.mid)); }));
  $$('.callmsg', box).forEach((cm) => (cm.onclick = () => startCall(S.openChat, cm.dataset.video === '1')));
  if (S.search?.hits?.length && S.search.i >= 0) document.querySelector(`.msg[data-mid="${CSS.escape(S.search.hits[S.search.i])}"]`)?.classList.add('hit');
  attachSwipeReply(box, byId);
  $$('.photo', box).forEach((img) => (img.onclick = () => showViewer(byId.get(img.closest('.msg').dataset.mid))));
  $$('.photo', box).forEach((img) => img.addEventListener('load', () => {
    if (box.scrollHeight - box.scrollTop - box.clientHeight < 600) box.scrollTop = box.scrollHeight;
  }, { once: true }));
  $$('.aud', box).forEach((a) => (a.querySelector('.aplay').onclick = () => toggleAudio(byId.get(a.dataset.aud))));
  syncAudioUI();
  $$('.msg .bub', box).forEach((b) => attachLongPress(b, () => messageMenu(byId.get(b.parentElement.dataset.mid))));
}

// ---------- uzun basma menüsü: kopyala / düzenle / sil ----------
function attachLongPress(el, fn) {
  let t = null, sx = 0, sy = 0;
  const clear = () => { clearTimeout(t); t = null; };
  el.addEventListener('touchstart', (e) => {
    const p = e.touches[0]; sx = p.clientX; sy = p.clientY;
    clear(); t = setTimeout(() => { t = null; el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 200); fn(); }, 450);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (Math.abs(p.clientX - sx) > 10 || Math.abs(p.clientY - sy) > 10) clear(); }, { passive: true });
  el.addEventListener('touchend', clear);
  el.addEventListener('touchcancel', clear);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); clear(); fn(); });
}

// Balonu sağa kaydırınca yanıtla
function attachSwipeReply(box, byId) {
  box._byId = byId;
  if (box._swipe) return;
  box._swipe = true;
  let el = null, sx = 0, sy = 0, dx = 0, lock = null;
  box.addEventListener('touchstart', (e) => {
    const b = e.target.closest('.bub'); if (!b || e.target.closest('.aud, .abar')) { el = null; return; }
    el = b; const p = e.touches[0]; sx = p.clientX; sy = p.clientY; dx = 0; lock = null;
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (!el) return;
    const p = e.touches[0], x = p.clientX - sx, y = p.clientY - sy;
    if (!lock) { if (Math.abs(x) < 8 && Math.abs(y) < 8) return; lock = Math.abs(x) > Math.abs(y) * 1.3 && x > 0 ? 'x' : 'y'; }
    if (lock !== 'x') { el = null; return; }
    dx = Math.max(0, Math.min(90, x));
    el.style.transform = `translateX(${dx}px)`;
    el.parentElement.style.setProperty('--sw', Math.min(1, dx / 60));
    el.parentElement.classList.add('swiping');
  }, { passive: true });
  const end = () => {
    if (!el) return;
    const b = el; el = null;
    b.style.transition = 'transform .18s'; b.style.transform = '';
    setTimeout(() => { b.style.transition = ''; }, 200);
    b.parentElement.classList.remove('swiping');
    if (dx >= 60) {
      const m = box._byId.get(b.parentElement.dataset.mid);
      if (m && !m.deleted && m.type !== 'system') { navigator.vibrate?.(15); setReply(m); }
    }
  };
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
}

function messageMenu(m) {
  if (!m || m.deleted || m.type === 'system') return;
  const mine = m.senderId === uid();
  const items = [];
  const myR = m.reactions?.[uid()];
  if (!m.pending) items.push(`<div class="emojirow">${EMOJIS.map((e) => `<button class="emo ${myR === e ? 'on' : ''}" data-e="${e}">${e}</button>`).join('')}</div>`);
  if (!m.pending) items.push(`<button class="sitem" id="mreply">${icon('reply')}<span>Yanıtla</span></button>`);
  if (m.text) items.push(`<button class="sitem" id="mcopy">${icon('copy')}<span>Kopyala</span></button>`);
  if ((m.type === 'image' || m.type === 'video') && !m.pending) items.push(`<button class="sitem" id="msave">${icon('download')}<span>Galeriye kaydet</span></button>`);
  if (mine && !m.pending) items.push(`<button class="sitem" id="minfo">${icon('info')}<span>Bilgi</span></button>`);
  if (mine && m.type === 'text' && !m.pending) items.push(`<button class="sitem" id="medit">${icon('edit')}<span>Düzenle</span></button>`);
  if (mine && !m.pending) items.push(`<button class="sitem danger" id="mdel">${icon('trash')}<span>Herkesten sil</span></button>`);
  if (!items.length) return;
  openSheet(items.join(''));
  $$('#sheet .emo').forEach((b) => (b.onclick = () => { closeOverlays(); react(m, b.dataset.e); }));
  const rp = $('#mreply');
  if (rp) rp.onclick = () => { closeOverlays(); setReply(m); };
  const inf = $('#minfo');
  if (inf) inf.onclick = () => messageInfo(m);
  const cp = $('#mcopy');
  if (cp) cp.onclick = () => { closeOverlays(); copyText(m.text); };
  const sv = $('#msave');
  if (sv) sv.onclick = () => { closeOverlays(); saveMedia(S.openChat, m); };
  const ed = $('#medit');
  if (ed) ed.onclick = () => editMessage(m);
  const dl = $('#mdel');
  if (dl) dl.onclick = async () => { closeOverlays(); if (await confirmSheet('Bu mesaj herkesten silinsin mi?', 'Sil')) deleteMessage(m); };
}

// Kim okudu / kime iletildi
function messageInfo(m) {
  const c = S.chats.get(S.openChat); if (!c) return;
  const t = ms(m.at);
  const rows = c.members.filter((x) => x !== uid()).map((o) => {
    const r = ms(c.reads?.[o]), d = Math.max(r, ms(c.delivered?.[o]));
    const st = r >= t ? `<span class="tick read">✓✓</span> Okudu` : d >= t ? `<span class="tick">✓✓</span> İletildi` : `<span class="tick">✓</span> Gönderildi`;
    return `<div class="row">${avatar(userName(o, c.names?.[o]), o, false, 'sm', photoOf(o))}
      <div class="rbody"><div class="rname">${esc(userName(o, c.names?.[o]))}</div><div class="rprev infost">${st}</div></div></div>`;
  }).join('');
  openSheet(`<div class="sheettitle">Mesaj bilgisi</div><div class="infomsg">${esc(m.type === 'text' ? m.text : replySnippet(m))}</div>
    <div class="muted infotime">${fmtDay(t)} ${fmtTime(t)} gönderildi</div>${rows}`);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* yoksay */ }
    ta.remove();
  }
  toast('Kopyalandı.');
}

const isLastMsg = (m) => S.msgs.filter((x) => x.type !== 'system').slice(-1)[0]?.id === m.id;

function editMessage(m) {
  openSheet(`<div class="sheettitle">Mesajı düzenle</div>
    <div class="form"><textarea id="edt" class="edtarea" maxlength="4000">${esc(m.text)}</textarea></div>
    <div class="sbtns"><button class="btn ghost" id="cno">Vazgeç</button><button class="btn primary" id="cok">Kaydet</button></div>`);
  const ta = $('#edt');
  setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
  $('#cno').onclick = closeOverlays;
  $('#cok').onclick = async () => {
    const text = ta.value.trim();
    closeOverlays();
    if (!text || text === m.text) return;
    const chatId = S.openChat;
    try {
      const b = writeBatch(db);
      b.update(doc(db, 'chats', chatId, 'messages', m.id), { text, edited: true });
      if (isLastMsg(m)) b.update(doc(db, 'chats', chatId), { 'lastMessage.text': text.slice(0, 200) });
      await b.commit();
    } catch (e) { toast('Düzenlenemedi: ' + errText(e)); }
  };
}

async function deleteMessage(m) {
  const chatId = S.openChat;
  try {
    const b = writeBatch(db);
    b.update(doc(db, 'chats', chatId, 'messages', m.id), { deleted: true, text: '', image: deleteField(), audio: deleteField() });
    for (let i = 0; i < (m.parts || 0); i++) b.delete(doc(db, 'chats', chatId, 'parts', `${m.full}_${i}`));
    if (isLastMsg(m)) b.update(doc(db, 'chats', chatId), { 'lastMessage.type': 'deleted', 'lastMessage.text': '' });
    await b.commit();
  } catch (e) { toast('Silinemedi: ' + errText(e)); }
}

// ---------- sesli mesaj: kayıt ----------
let rec = null;
async function startRecording(chatId) {
  if (rec) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { toast('Mikrofon izni verilmedi.'); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  let mr;
  try { mr = new MediaRecorder(stream, { mimeType: mime || undefined, audioBitsPerSecond: 24000 }); }
  catch { stream.getTracks().forEach((t) => t.stop()); toast('Ses kaydı bu cihazda desteklenmiyor.'); return; }
  const chunks = [];
  rec = { mr, stream, chunks, start: Date.now(), chatId, send: false, timer: null };
  mr.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  mr.onstop = async () => {
    const r = rec; rec = null;
    r.stream.getTracks().forEach((t) => t.stop());
    clearInterval(r.timer);
    $('#screen')?.classList.remove('recording');
    if (!r.send || !chunks.length) return;
    const dur = (Date.now() - r.start) / 1000;
    if (dur < 0.8) { toast('Kayıt çok kısa.'); return; }
    const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
    if (blob.size > 680_000) { toast('Kayıt çok uzun, gönderilemedi.'); return; }
    const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
    sendMessage(r.chatId, { type: 'audio', audio: data, dur: Math.round(dur) });
  };
  mr.start(1000);
  $('#screen').classList.add('recording');
  const tick = () => {
    const s = (Date.now() - rec.start) / 1000;
    const el = $('#rect'); if (el) el.textContent = fmtDur(s);
    if (s >= 180) finishRecording(chatId);   // en fazla 3 dakika
  };
  rec.timer = setInterval(() => { if (rec) tick(); }, 250);
}
function finishRecording() { if (rec && rec.mr.state !== 'inactive') { rec.send = true; rec.mr.stop(); } }
function cancelRecording() { if (rec && rec.mr.state !== 'inactive') { rec.send = false; rec.mr.stop(); } }

// ---------- sesli mesaj: çalma ----------
const player = new Audio();
let playingId = null;
player.ontimeupdate = syncAudioUI;
player.onended = () => { playingId = null; syncAudioUI(); };
function toggleAudio(m) {
  if (!m?.audio) return;
  if (playingId === m.id) { if (player.paused) player.play(); else player.pause(); syncAudioUI(); return; }
  playingId = m.id;
  player.src = m.audio;
  player.play().catch(() => toast('Ses çalınamadı.'));
  syncAudioUI();
}
function stopAudio() { if (playingId) { player.pause(); playingId = null; } }
player.onpause = syncAudioUI;
player.onplay = syncAudioUI;
function syncAudioUI() {
  $$('.aud').forEach((a) => {
    const on = a.dataset.aud === playingId;
    const playing = on && !player.paused;
    a.querySelector('.aplay').innerHTML = icon(playing ? 'pause' : 'play');
    const d = player.duration && isFinite(player.duration) ? player.duration : 0;
    a.querySelector('.afill').style.width = on && d ? `${(player.currentTime / d) * 100}%` : '0%';
    if (on && player.currentTime) a.querySelector('.adur').textContent = fmtDur(player.currentTime);
    else { const m = S.msgs.find((x) => x.id === a.dataset.aud); if (m) a.querySelector('.adur').textContent = fmtDur(m.dur || 0); }
  });
}

function markRead() {
  const id = S.openChat;
  if (!id || !S.fg || KL.locked) return;
  const c = S.chats.get(id);
  if (!c || !isUnread(c)) return;
  if (Date.now() - S.readMarkAt < 1500) { clearTimeout(markRead.t); markRead.t = setTimeout(markRead, 1600); return; }
  S.readMarkAt = Date.now();
  updateDoc(doc(db, 'chats', id), { [`reads.${uid()}`]: serverTimestamp() }).catch(() => {});
}

function sendMessage(chatId, msg, parts = null) {
  const me = uid();
  const myName = S.me?.name || '';
  const batch = writeBatch(db);
  const mref = doc(collection(db, 'chats', chatId, 'messages'));
  if (S.replyTo && !msg.replyTo && S.openChat === chatId && msg.type !== 'call') { msg = { ...msg, replyTo: S.replyTo }; setReply(null); }
  const chat = S.chats.get(chatId), exp = newExp(chatId);
  if (parts) parts.forEach((d, i) => batch.set(doc(db, 'chats', chatId, 'parts', `${msg.full}_${i}`), { d, i, senderId: me, ...exp }));
  batch.set(mref, { ...msg, ...exp, senderId: me, senderName: myName, at: serverTimestamp() });
  const chatUpd = {
    lastMessage: { type: msg.type, text: msg.type === 'text' ? msg.text.slice(0, 200) : (msg.text || ''), senderId: me, senderName: myName, ...exp },
    updatedAt: serverTimestamp(),
    [`reads.${me}`]: serverTimestamp(),
  };
  if (S.typingWriteAt) { S.typingWriteAt = 0; chatUpd[`typing.${me}`] = deleteField(); }
  batch.update(doc(db, 'chats', chatId), chatUpd);
  return batch.commit().then(() => true, (e) => {
    toast(e?.code === 'permission-denied' && chat?.type !== 'group' ? 'Bu kişiye şu an mesaj gönderemiyorsun.' : 'Gönderilemedi: ' + errText(e), 4000);
    return false;
  });
}

// ---------- fotoğraf ----------
// onPick(url): seçilen ya da çekilen fotoğrafın adresiyle çağrılır
function choosePhoto(title, onPick, extra = '') {
  if (!NATIVE && !extra) return pickPhotoWeb(onPick);
  openSheet(`<div class="sheettitle">${esc(title)}</div>
    <button class="sitem" id="pcam">${icon('camera')}<span>Fotoğraf çek</span></button>
    <button class="sitem" id="pgal">${icon('image')}<span>Galeriden seç</span></button>${extra}`);
  $('#pcam').onclick = () => { closeOverlays(); NATIVE ? getPhoto('camera', onPick) : pickPhotoWeb(onPick); };
  $('#pgal').onclick = () => { closeOverlays(); NATIVE ? getPhoto('gallery', onPick) : pickPhotoWeb(onPick); };
}
function pickMedia(chatId) {
  openSheet(`<div class="sheettitle">Gönder</div>
    <button class="sitem" id="pcam">${icon('camera')}<span>Fotoğraf çek</span></button>
    <button class="sitem" id="pgal">${icon('image')}<span>Galeriden fotoğraf</span></button>
    <button class="sitem" id="vcam">${icon('video')}<span>Video çek</span></button>
    <button class="sitem" id="vgal">${icon('video')}<span>Galeriden video</span></button>`);
  const onPhoto = (url) => sendImageFrom(chatId, url);
  const onVideo = (url) => sendVideoFrom(chatId, url);
  $('#pcam').onclick = () => { closeOverlays(); NATIVE ? getPhoto('camera', onPhoto) : pickPhotoWeb(onPhoto); };
  $('#pgal').onclick = () => { closeOverlays(); NATIVE ? getPhoto('gallery', onPhoto) : pickPhotoWeb(onPhoto); };
  $('#vcam').onclick = () => { closeOverlays(); getVideo('camera', onVideo); };
  $('#vgal').onclick = () => { closeOverlays(); getVideo('gallery', onVideo); };
}

// ---------- video ----------
const VIDEO_MAX = 30 * 1024 * 1024;   // Firestore'a parça parça yazılır; Spark planının 1 GB'lık alanı çabuk dolmasın
async function getVideo(src, onPick) {
  if (!NATIVE) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'video/*';
    inp.onchange = () => { const f = inp.files?.[0]; if (f) onPick(URL.createObjectURL(f)); };
    inp.click();
    return;
  }
  try {
    const res = src === 'camera'
      ? await Camera.recordVideo({ saveToGallery: false, isPersistent: false })
      : (await Camera.chooseFromGallery({ mediaType: MediaTypeSelection.Video, allowMultipleSelection: false })).results?.[0];
    if (!res) return;
    const url = res.webPath || (res.uri ? Capacitor.convertFileSrc(res.uri) : null);
    if (!url) throw new Error('Video okunamadı');
    await onPick(url);
  } catch (e) {
    const m = String(e?.message || e);
    if (/cancel|iptal|0006|0013|0020/i.test(m + (e?.code || ''))) return;
    toast('Video alınamadı: ' + m);
  }
}

// Videonun ilk karesinden küçük resim + süre + boyut
function videoInfo(url) {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    const t = setTimeout(() => rej(new Error('Video açılamadı')), 15000);
    v.onerror = () => { clearTimeout(t); rej(new Error('Bu video biçimi desteklenmiyor')); };
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 3); };
    v.onseeked = () => {
      clearTimeout(t);
      const max = 720, w0 = v.videoWidth || 640, h0 = v.videoHeight || 360, s = Math.min(1, max / Math.max(w0, h0));
      const cv = document.createElement('canvas'); cv.width = Math.round(w0 * s); cv.height = Math.round(h0 * s);
      cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      res({ thumb: cv.toDataURL('image/jpeg', 0.72), w: cv.width, h: cv.height, dur: Math.round(v.duration || 0) });
    };
  });
}

const blobToDataUrl = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });

// Büyük veriyi parçalara bölüp toplu yazmalarla (her biri < 10 MB) kaydeder.
async function writeParts(basePath, key, data, onProgress) {
  const parts = [], exp = basePath[0] === 'chats' ? newExp(basePath[1]) : {};
  for (let i = 0; i < data.length; i += PART) parts.push(data.slice(i, i + PART));
  for (let i = 0; i < parts.length; i += 8) {
    const b = writeBatch(db);
    parts.slice(i, i + 8).forEach((d, j) => b.set(doc(db, ...basePath, `${key}_${i + j}`), { d, i: i + j, senderId: uid(), ...exp }));
    await b.commit();
    onProgress?.(Math.min(parts.length, i + 8) / parts.length);
  }
  return parts.length;
}

async function prepVideo(url, max = VIDEO_MAX) {
  const blob = await (await fetch(url)).blob();
  if (blob.size > max) throw new Error(`Video çok büyük (${(blob.size / 1048576).toFixed(1)} MB). En fazla ${Math.round(max / 1048576)} MB gönderilebilir.`);
  const info = await videoInfo(url);
  let data = await blobToDataUrl(blob);
  if (!/^data:video\//.test(data)) data = data.replace(/^data:[^;,]*/, 'data:video/mp4');
  return { ...info, data, mime: data.slice(5, data.indexOf(';')) };
}

async function sendVideoFrom(chatId, url) {
  toast('Video hazırlanıyor…', 60000);
  try {
    const v = await prepVideo(url);
    const key = Math.random().toString(36).slice(2, 12);
    const n = await writeParts(['chats', chatId, 'parts'], key, v.data, (p) => toast(`Video yükleniyor… %${Math.round(p * 100)}`, 60000));
    cacheFull(key, v.data);
    sendMessage(chatId, { type: 'video', image: v.thumb, w: v.w, h: v.h, dur: v.dur, mime: v.mime, full: key, parts: n, text: '' });
    toast('Video gönderildi.');
  } catch (e) { toast('Video gönderilemedi: ' + errText(e), 5000); }
}

function cacheFull(key, data) {
  // Büyük videolar belleği doldurmasın: önbellekte en fazla ~40 MB tut
  let total = data.length;
  for (const [k, v] of [...S.fullCache].reverse()) { total += v.length; if (total > 40_000_000) S.fullCache.delete(k); }
  S.fullCache.set(key, data);
}

function dataUrlToBlob(data) {
  const mime = data.slice(5, data.indexOf(';'));
  const bin = atob(data.slice(data.indexOf(',') + 1));
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// ---------- galeriye kaydet ----------
const MedyaPlugin = registerPlugin('Medya');
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/3gpp': '3gp', 'video/quicktime': 'mov' };
async function saveDataUrl(data, base) {
  const mime = data.slice(5, data.indexOf(';')) || 'image/jpeg';
  const ad = `${base}.${EXT[mime] || mime.split('/')[1] || 'bin'}`;
  if (!NATIVE) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(dataUrlToBlob(data)); a.download = ad; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return;
  }
  const b64 = data.slice(data.indexOf(',') + 1);
  const { id } = await MedyaPlugin.baslat();
  try {
    for (let i = 0; i < b64.length; i += 3_000_000) await MedyaPlugin.ekle({ id, veri: b64.slice(i, i + 3_000_000) });
    await MedyaPlugin.bitir({ id, ad, mime });
  } catch (e) { MedyaPlugin.iptal({ id }).catch(() => {}); throw e; }
}
const stamp = () => { const d = new Date(); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; };

async function saveMedia(chatId, m, basePath = null) {
  if (!m || (m.type !== 'image' && m.type !== 'video')) return;
  const video = m.type === 'video';
  toast(video ? 'Video indiriliyor…' : 'Fotoğraf indiriliyor…', 60000);
  try {
    const data = m.full ? await loadFull(chatId, m, basePath) : m.image;
    await saveDataUrl(data, `Lenger_${stamp()}`);
    toast(video ? 'Video galeriye kaydedildi (Filmler/Lenger).' : 'Fotoğraf galeriye kaydedildi (Resimler/Lenger).', 3500);
  } catch (e) { toast('Kaydedilemedi: ' + errText(e), 4000); }
}

async function getPhoto(src, onPick) {
  try {
    const opts = { quality: 100, correctOrientation: true, editable: 'no' };
    const res = src === 'camera'
      ? await Camera.takePhoto(opts)
      : (await Camera.chooseFromGallery({ ...opts, mediaType: MediaTypeSelection.Photo, allowMultipleSelection: false })).results?.[0];
    if (!res) return;
    const url = res.webPath || (res.uri ? Capacitor.convertFileSrc(res.uri) : null);
    if (!url) throw new Error('Fotoğraf okunamadı');
    await onPick(url);
  } catch (e) {
    const m = String(e?.message || e);
    if (/cancel|iptal|0006|0013|0020/i.test(m + (e?.code || ''))) return;
    toast('Fotoğraf alınamadı: ' + m);
  }
}

function pickPhotoWeb(onPick) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { const f = inp.files?.[0]; if (f) onPick(URL.createObjectURL(f)); };
  inp.click();
}

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Resim yüklenemedi')); i.src = url; });
}

// Fotoğrafı max kenar ve karakter sınırına göre JPEG dataURL'e çevirir.
function compressImg(img, max, q, limitChars, square = false) {
  let out, w, h;
  for (let i = 0; i < 10; i++) {
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (square) { const m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m; }
    const s = Math.min(1, max / Math.max(sw, sh));
    w = Math.round(sw * s); h = Math.round(sh * s);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    out = cv.toDataURL('image/jpeg', q);
    if (out.length < limitChars) break;
    if (q > 0.6) q -= 0.08; else max = Math.round(max * 0.85);
  }
  return { data: out, w, h };
}

// Tam kalite: büyük fotoğraf ~900 KB'lık parçalara bölünüp "parts" koleksiyonuna yazılır (Firestore belge sınırı 1 MB).
const PART = 900_000;
async function sendImageFrom(chatId, url) {
  toast('Fotoğraf hazırlanıyor…', 1500);
  try {
    const img = await loadImage(url);
    const thumb = compressImg(img, 720, 0.75, 150_000);
    // Orijinal dosya 6 MB'tan küçükse olduğu gibi (hiç sıkıştırmadan) gönderilir; değilse en az kayıpla küçültülür.
    let full = null;
    try {
      const blob = await (await fetch(url)).blob();
      if (blob.size <= 4_500_000 && /^image\//.test(blob.type)) {
        const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
        full = { data, w: img.naturalWidth, h: img.naturalHeight };
      }
    } catch { /* yeniden sıkıştırmaya düş */ }
    if (!full) full = compressImg(img, 4096, 0.93, 6_000_000);
    const msg = { type: 'image', image: thumb.data, w: thumb.w, h: thumb.h, text: '' };
    let parts = null;
    if (full.data.length > thumb.data.length) {
      parts = [];
      for (let i = 0; i < full.data.length; i += PART) parts.push(full.data.slice(i, i + PART));
      msg.full = Math.random().toString(36).slice(2, 12);
      msg.parts = parts.length;
      S.fullCache.set(msg.full, full.data);
    }
    sendMessage(chatId, msg, parts);
  } catch (e) { toast('Fotoğraf gönderilemedi: ' + errText(e)); }
}

// basePath: parçaların koleksiyonu (varsayılan sohbetin "parts"ı; durumlarda statuses/{sahip}/parts)
async function loadFull(chatId, m, basePath = null) {
  if (S.fullCache.has(m.full)) return S.fullCache.get(m.full);
  const bp = basePath || ['chats', chatId, 'parts'];
  const snaps = await Promise.all(Array.from({ length: m.parts }, (_, i) => getDoc(doc(db, ...bp, `${m.full}_${i}`))));
  if (snaps.some((s) => !s.exists())) throw new Error('eksik parça');
  const data = snaps.map((s) => s.data().d).join('');
  cacheFull(m.full, data);
  return data;
}

let viewerUrl = null;
function closeViewer() {
  const v = $('#viewer');
  v.classList.remove('show');
  v.querySelector('video')?.pause();
  v.innerHTML = '';
  if (viewerUrl) { URL.revokeObjectURL(viewerUrl); viewerUrl = null; }
}

function showViewer(m) {
  if (!m) return;
  const v = $('#viewer');
  const video = m.type === 'video';
  const chatId = S.openChat;
  v.innerHTML = `<div class="vtop"><button class="ibtn vbtn" id="vdl" aria-label="Galeriye kaydet">${icon('download')}</button>
      <button class="ibtn vbtn" id="vx" aria-label="Kapat">${icon('close')}</button></div>
    <img src="${esc(m.image)}" alt="">
    ${m.full ? `<div class="vload">${video ? 'Video yükleniyor…' : 'Tam kalite yükleniyor…'}</div>` : ''}`;
  v.classList.add('show');
  v.onclick = (e) => { if (e.target === v || e.target.tagName === 'IMG') closeViewer(); };
  $('#vx').onclick = closeViewer;
  $('#vdl').onclick = (e) => { e.stopPropagation(); saveMedia(chatId, m); };
  if (!m.full) return;
  loadFull(chatId, m).then((data) => {
    if (!v.classList.contains('show')) return;
    v.querySelector('.vload')?.remove();
    if (video) {
      viewerUrl = URL.createObjectURL(dataUrlToBlob(data));
      const el = document.createElement('video');
      el.src = viewerUrl; el.controls = true; el.autoplay = true; el.playsInline = true;
      v.querySelector('img')?.replaceWith(el);
    } else { const im = v.querySelector('img'); if (im) im.src = data; }
  }).catch(() => { const l = v.querySelector('.vload'); if (l) l.textContent = video ? 'Video yüklenemedi' : 'Tam kalite yüklenemedi'; });
}

async function setProfilePhoto(url) {
  try {
    const img = await loadImage(url);
    const { data } = compressImg(img, 320, 0.82, 90_000, true);
    await updateDoc(doc(db, 'users', uid()), { photo: data });
    toast('Profil fotoğrafı güncellendi.');
  } catch (e) { toast('Fotoğraf kaydedilemedi: ' + errText(e)); }
}

// ---------- alt sayfa (sheet) ----------
function openSheet(html) {
  const w = $('#sheetwrap');
  $('#sheet').innerHTML = html;
  w.classList.add('show');
  w.onclick = (e) => { if (e.target === w) closeOverlays(); };
}
// En üstteki katmanı kapatır: önce alt sayfa (durum ekranının üstünde de açılabilir), sonra durum, sonra görüntüleyici.
function closeOverlays() {
  if ($('#sheetwrap').classList.contains('show')) {
    $('#sheetwrap').classList.remove('show');
    if ($('#story')?.classList.contains('show')) storyResume();
    return true;
  }
  if ($('#story')?.classList.contains('show')) { closeStory(); return true; }
  if ($('#viewer').classList.contains('show')) { closeViewer(); return true; }
  return false;
}
function confirmSheet(text, okLabel, danger = true) {
  return new Promise((resolve) => {
    openSheet(`<div class="sheettitle">${esc(text)}</div>
      <div class="sbtns"><button class="btn ghost" id="cno">Vazgeç</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" id="cok">${esc(okLabel)}</button></div>`);
    $('#cno').onclick = () => { closeOverlays(); resolve(false); };
    $('#cok').onclick = () => { closeOverlays(); resolve(true); };
  });
}

async function showUserSheet(id) {
  await fetchUser(id);
  const u = S.users.get(id) || { name: '…', username: '' };
  const c = [...S.chats.values()].find((x) => x.type !== 'group' && otherOf(x) === id);
  openSheet(`<div class="usercard">${avatar(u.name, id, false, 'lg', u.photo)}
    <div class="uname">${esc(u.name)}</div><div class="muted">@${esc(u.username)}</div></div>${id === uid() ? '' : c ? chatOptions(c, false) : blockButton(id)}`);
  bindChatOptions($('#sheet'), c);
}

// ---------- kişi arama ----------
async function searchUsers(term) {
  const t = normUser(term), n = String(term || '').trim().toLocaleLowerCase('tr-TR');
  if (t.length < 2 && n.length < 2) return [];
  const qs = [];
  if (t) qs.push(query(collection(db, 'users'), where('username', '>=', t), where('username', '<=', t + ''), limit(15)));
  if (n) qs.push(query(collection(db, 'users'), where('nameLower', '>=', n), where('nameLower', '<=', n + ''), limit(15)));
  const out = new Map();
  for (const snap of await Promise.all(qs.map((q) => getDocs(q)))) {
    snap.forEach((d) => { if (d.id !== uid()) { out.set(d.id, d.data()); S.users.set(d.id, d.data()); } });
  }
  return [...out.values()];
}

function userSearchUI(box, { onPick, selected, exclude = [] }) {
  box.innerHTML = `<div class="searchbox">${icon('search')}<input id="us" placeholder="Ad veya kullanıcı adı ara" autocapitalize="none"></div>
    <div class="list" id="ures"><div class="hint">Aramak için en az 2 harf yaz.</div></div>`;
  const inp = $('#us', box), res = $('#ures', box);
  let seq = 0;
  inp.oninput = () => {
    clearTimeout(inp.t);
    inp.t = setTimeout(async () => {
      const my = ++seq;
      const v = inp.value;
      if (v.trim().length < 2) { res.innerHTML = '<div class="hint">Aramak için en az 2 harf yaz.</div>'; return; }
      res.innerHTML = '<div class="hint">Aranıyor…</div>';
      let list;
      try { list = (await searchUsers(v)).filter((u) => !exclude.includes(u.uid)); }
      catch (e) { if (my === seq) res.innerHTML = `<div class="hint">${esc(errText(e))}</div>`; return; }
      if (my !== seq) return;
      if (!list.length) { res.innerHTML = '<div class="hint">Kimse bulunamadı.</div>'; return; }
      res.innerHTML = list.map((u) => `<div class="row" data-uid="${esc(u.uid)}">${avatar(u.name, u.uid, false, '', u.photo)}
        <div class="rbody"><div class="rname">${esc(u.name)}</div><div class="rprev">@${esc(u.username)}</div></div>
        ${selected ? `<span class="chk ${selected.has(u.uid) ? 'on' : ''}">${icon('check')}</span>` : ''}</div>`).join('');
      $$('.row', res).forEach((r) => (r.onclick = () => onPick(S.users.get(r.dataset.uid), r)));
    }, 300);
  };
  setTimeout(() => inp.focus(), 50);
}

function renderNewChat(el) {
  el.innerHTML = `<header class="bar"><button class="ibtn" id="bk">${icon('back')}</button><div class="btitle">Yeni sohbet</div></header>
    <div class="row action" id="ng">${avatar('', 'grp', true)}<div class="rbody"><div class="rname">Yeni grup</div></div></div>
    <div id="sr"></div>`;
  $('#bk').onclick = back;
  $('#ng').onclick = () => go('newgroup', {}, true);
  userSearchUI($('#sr'), { onPick: (u) => openDirect(u) });
}

async function openDirect(u) {
  const me = uid();
  const id = [me, u.uid].sort().join('_');
  if (!S.chats.has(id)) {
    try {
      const ref = doc(db, 'chats', id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          type: 'direct', members: [me, u.uid],
          names: { [me]: S.me?.name || '', [u.uid]: u.name },
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reads: { [me]: serverTimestamp() },
        });
      }
      S.chats.set(id, { id, ...(snap.exists() ? snap.data() : { type: 'direct', members: [me, u.uid], names: {} }) });
    } catch (e) { toast('Sohbet açılamadı: ' + errText(e)); return; }
  }
  S.stack = [{ route: 'list', params: {} }];
  go('chat', { id });
}

function renderNewGroup(el) {
  const sel = new Map();
  el.innerHTML = `<header class="bar"><button class="ibtn" id="bk">${icon('back')}</button><div class="btitle">Yeni grup</div></header>
    <div class="form pad"><label>Grup adı<input id="gname" maxlength="50" placeholder="Örn. Aile"></label></div>
    <div class="chips" id="chips"></div>
    <div id="sr"></div>
    <button class="fab" id="gok" aria-label="Oluştur">${icon('check')}</button>`;
  $('#bk').onclick = back;
  const drawChips = () => {
    $('#chips').innerHTML = [...sel.values()].map((u) => `<span class="chip" data-uid="${esc(u.uid)}">${esc(u.name)} ✕</span>`).join('');
    $$('.chip').forEach((c) => (c.onclick = () => { sel.delete(c.dataset.uid); drawChips(); $(`[data-uid="${c.dataset.uid}"] .chk`)?.classList.remove('on'); }));
  };
  userSearchUI($('#sr'), {
    selected: sel,
    onPick: (u, row) => {
      if (sel.has(u.uid)) sel.delete(u.uid); else sel.set(u.uid, u);
      row.querySelector('.chk')?.classList.toggle('on', sel.has(u.uid));
      drawChips();
    },
  });
  $('#gok').onclick = async () => {
    const name = $('#gname').value.trim();
    if (!name) return toast('Grup adı yaz.');
    if (!sel.size) return toast('En az bir kişi seç.');
    const me = uid();
    const members = [me, ...sel.keys()];
    const names = { [me]: S.me?.name || '' };
    sel.forEach((u) => (names[u.uid] = u.name));
    $('#gok').disabled = true;
    try {
      const ref = await addDoc(collection(db, 'chats'), {
        type: 'group', name, members, admins: [me], names, createdBy: me,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(), reads: { [me]: serverTimestamp() },
        lastMessage: { type: 'text', text: `${S.me?.name || ''} grubu oluşturdu`, senderId: me, system: true },
      });
      S.chats.set(ref.id, { id: ref.id, type: 'group', name, members, admins: [me], names });
      S.stack = [{ route: 'list', params: {} }];
      go('chat', { id: ref.id });
    } catch (e) { $('#gok').disabled = false; toast('Grup oluşturulamadı: ' + errText(e)); }
  };
}

function renderGroupInfo(el, { id }) {
  const c = S.chats.get(id); if (!c) return;
  const admin = (c.admins || []).includes(uid());
  el.innerHTML = `<header class="bar"><button class="ibtn" id="bk">${icon('back')}</button><div class="btitle">Grup bilgisi</div></header>
    <div class="scroll">
    <div class="usercard">${avatar(c.name, c.id, true, 'lg')}<div class="uname">${esc(c.name)}</div>
      <div class="muted">${c.members.length} üye</div>
      <button class="btn ghost small" id="ren">Adı değiştir</button></div>
    <div id="gopt">${chatOptions(c, false)}</div>
    <div class="section">Üyeler</div>
    ${admin ? `<div class="row action" id="addm">${avatar('', 'add', false)}<div class="rbody"><div class="rname">Üye ekle</div></div></div>` : ''}
    <div class="list">${c.members.map((m) => `<div class="row" data-uid="${esc(m)}">${avatar(userName(m, c.names?.[m]), m, false, '', photoOf(m))}
      <div class="rbody"><div class="rname">${m === uid() ? 'Sen' : esc(userName(m, c.names?.[m]))}</div>
      <div class="rprev">${(c.admins || []).includes(m) ? 'Yönetici' : ''}</div></div>
      ${admin && m !== uid() ? `<button class="ibtn rm" data-rm="${esc(m)}" aria-label="Çıkar">${icon('close')}</button>` : ''}</div>`).join('')}</div>
    <button class="btn danger wide" id="leave">Gruptan çık</button></div>`;
  $('#bk').onclick = back;
  bindChatOptions($('#gopt'), c);
  $('#ren').onclick = () => {
    openSheet(`<div class="sheettitle">Grup adı</div><div class="form"><input id="nn" maxlength="50" value="${esc(c.name)}"></div>
      <div class="sbtns"><button class="btn ghost" id="cno">Vazgeç</button><button class="btn primary" id="cok">Kaydet</button></div>`);
    $('#cno').onclick = closeOverlays;
    $('#cok').onclick = async () => {
      const n = $('#nn').value.trim(); if (!n) return;
      closeOverlays();
      try {
        const b = writeBatch(db);
        b.update(doc(db, 'chats', id), { name: n });
        b.set(doc(collection(db, 'chats', id, 'messages')), { type: 'system', text: `${S.me?.name} grup adını "${n}" yaptı`, senderId: uid(), at: serverTimestamp() });
        await b.commit();
      } catch (e) { toast(errText(e)); }
    };
  };
  $$('.row[data-uid]').forEach((r) => (r.onclick = (e) => { if (!e.target.closest('.rm') && r.dataset.uid !== uid()) showUserSheet(r.dataset.uid); }));
  $$('[data-rm]').forEach((b) => (b.onclick = async () => {
    const m = b.dataset.rm;
    if (!(await confirmSheet(`${userName(m, c.names?.[m])} gruptan çıkarılsın mı?`, 'Çıkar'))) return;
    try {
      const bt = writeBatch(db);
      bt.update(doc(db, 'chats', id), { members: arrayRemove(m), admins: arrayRemove(m), [`names.${m}`]: deleteField() });
      bt.set(doc(collection(db, 'chats', id, 'messages')), { type: 'system', text: `${S.me?.name}, ${userName(m, c.names?.[m])} kişisini çıkardı`, senderId: uid(), at: serverTimestamp() });
      await bt.commit();
    } catch (e) { toast(errText(e)); }
  }));
  const addm = $('#addm');
  if (addm) addm.onclick = () => {
    openSheet(`<div class="sheettitle">Üye ekle</div><div id="sr" class="sheetsearch"></div>`);
    userSearchUI($('#sr'), {
      exclude: c.members,
      onPick: async (u) => {
        closeOverlays();
        try {
          const bt = writeBatch(db);
          bt.update(doc(db, 'chats', id), { members: arrayUnion(u.uid), [`names.${u.uid}`]: u.name });
          bt.set(doc(collection(db, 'chats', id, 'messages')), { type: 'system', text: `${S.me?.name}, ${u.name} kişisini ekledi`, senderId: uid(), at: serverTimestamp() });
          await bt.commit();
          toast(`${u.name} eklendi.`);
        } catch (e) { toast(errText(e)); }
      },
    });
  };
  $('#leave').onclick = async () => {
    if (!(await confirmSheet('Gruptan çıkmak istiyor musun?', 'Çık'))) return;
    const me = uid();
    try {
      const bt = writeBatch(db);
      bt.set(doc(collection(db, 'chats', id, 'messages')), { type: 'system', text: `${S.me?.name} gruptan ayrıldı`, senderId: me, at: serverTimestamp() });
      bt.update(doc(db, 'chats', id), { members: arrayRemove(me), admins: arrayRemove(me) });
      await bt.commit();
      S.chats.delete(id);
      reset('list');
    } catch (e) { toast(errText(e)); }
  };
}

// ---------- ayarlar ----------
function renderSettings(el) {
  const me = S.me || {};
  el.innerHTML = `<header class="bar"><button class="ibtn" id="bk">${icon('back')}</button><div class="btitle">Ayarlar</div></header>
    <div class="scroll">
    <div class="usercard"><div class="avwrap" id="myav">${avatar(me.name, uid(), false, 'lg', me.photo)}<span class="avedit">${icon('camera')}</span></div><div class="uname">${esc(me.name || '')}</div>
      <div class="muted">@${esc(me.username || '')} · ${esc(S.user?.email || '')}</div></div>
    <div class="form pad"><label>Görünen ad<input id="nm" maxlength="40" value="${esc(me.name || '')}"></label>
      <button class="btn primary" id="svn">Kaydet</button></div>
    <div class="section">Görünüm</div>
    <div class="temalar">${TEMALAR.map((t) => `<button class="tema${t.id === temaAl().id ? ' on' : ''}" data-tema="${t.id}">
      <div class="tprev" style="background:${t.p[0]}${t.acik ? ';box-shadow:inset 0 0 0 1px #0002' : ''}"><i style="background:${t.p[1]}"></i><i style="background:${t.p[2]}"></i><b style="background:${t.p[3]}"></b></div>
      <span>${t.id === temaAl().id ? icon('check') : ''}${esc(t.ad)}</span></button>`).join('')}</div>
    <div class="section">Bildirimler</div>
    <label class="toggle row"><div class="rbody"><div class="rname">Yeni mesaj bildirimi</div>
      <div class="rprev">Yeni mesajları telefon bildirimi olarak göster</div></div>
      <input type="checkbox" id="nt" ${notifOn() ? 'checked' : ''}><span class="sw"></span></label>
    <label class="toggle row"><div class="rbody"><div class="rname">Mesajı bildirimde göster</div>
      <div class="rprev">Kapalıyken yalnızca "Yeni mesaj" yazar</div></div>
      <input type="checkbox" id="onz" ${previewOn() ? 'checked' : ''}><span class="sw"></span></label>
    ${NATIVE ? `<label class="toggle row"><div class="rbody"><div class="rname">Uygulama kapalıyken de bildir</div>
      <div class="rprev">Bildirim çubuğunda küçük bir "Lenger" simgesi durur</div></div>
      <input type="checkbox" id="bgt" ${localStorage.getItem('lenger.bg') !== '0' ? 'checked' : ''}><span class="sw"></span></label>
    <div class="row" id="pilrow"><div class="rbody"><div class="rname">Pil kısıtlaması</div><div class="rprev" id="pilst">Denetleniyor…</div></div>
      <button class="btn ghost small" id="pilb" style="margin:0">Ayarla</button></div>` : ''}
    <div class="section">Gizlilik</div>
    ${NATIVE ? `<div class="row" id="kilrow"><div class="rbody"><div class="rname">Uygulama kilidi</div><div class="rprev" id="kilst">${KILIT.find(([v]) => v === kilitSure())?.[1] || 'Kapalı'}</div></div></div>` : ''}
    <div class="row" id="blkrow"><div class="rbody"><div class="rname">Engellenen kişiler</div><div class="rprev">${S.blocked.size ? `${S.blocked.size} kişi` : 'Kimse engelli değil'}</div></div></div>
    <div class="section">Uygulama</div>
    <div class="row"><div class="rbody"><div class="rname">Güncellemeler</div><div class="rprev" id="updst">Sürüm ${VERSION}</div></div>
      <button class="btn ghost small" id="updb" style="margin:0">Denetle</button></div>
    <button class="btn danger wide" id="lo">Çıkış yap</button>
    <div class="ver">Lenger ${VERSION}</div></div>`;
  $('#updb').onclick = (e) => updManual(e.currentTarget);
  $('#bk').onclick = back;
  $$('.tema', el).forEach((b) => {
    b.onclick = () => {
      const t = TEMALAR.find((x) => x.id === b.dataset.tema); if (!t) return;
      localStorage.setItem('lenger.tema', t.id);
      temaUygula(t);
      $$('.tema', el).forEach((x) => {
        const on = x === b; x.classList.toggle('on', on);
        x.querySelector('span').innerHTML = (on ? icon('check') : '') + esc(TEMALAR.find((y) => y.id === x.dataset.tema).ad);
      });
    };
  });
  $('#svn').onclick = async () => {
    const n = $('#nm').value.trim(); if (!n) return;
    try { await updateDoc(doc(db, 'users', uid()), { name: n, nameLower: n.toLocaleLowerCase('tr-TR') }); toast('Kaydedildi.'); }
    catch (e) { toast(errText(e)); }
  };
  $('#nt').onchange = (e) => { localStorage.setItem('lenger.notif', e.target.checked ? '1' : '0'); if (e.target.checked) initNotifications(true); syncBackground(); };
  $('#onz').onchange = (e) => { localStorage.setItem('lenger.onizleme', e.target.checked ? '1' : '0'); syncNativePrefs(); };
  $('#blkrow').onclick = blockedSheet;
  if ($('#kilrow')) $('#kilrow').onclick = kilitSheet;
  $('#myav').onclick = () => {
    choosePhoto('Profil fotoğrafı', setProfilePhoto,
      S.me?.photo ? `<button class="sitem danger" id="pdel">${icon('trash')}<span>Fotoğrafı kaldır</span></button>` : '');
    const del = $('#pdel');
    if (del) del.onclick = () => { closeOverlays(); updateDoc(doc(db, 'users', uid()), { photo: deleteField() }).catch((er) => toast(errText(er))); };
  };
  if (NATIVE) {
    $('#bgt').onchange = (e) => { localStorage.setItem('lenger.bg', e.target.checked ? '1' : '0'); syncBackground(); };
    const pil = async () => {
      try {
        const { serbest } = await ArkaplanPlugin.pilDurum();
        const st = $('#pilst'); if (!st) return;
        st.textContent = serbest ? 'Kaldırıldı, bildirimler gecikmeden gelir' : 'Açık: telefon kilitliyken bildirimler gecikebilir';
        $('#pilb').style.display = serbest ? 'none' : '';
      } catch { /* yoksay */ }
    };
    pil();
    $('#pilb').onclick = () => { ArkaplanPlugin.pilAyari().catch(() => {}); };
    renderSettings.pil = pil;
  }
  $('#lo').onclick = async () => { if (await confirmSheet('Çıkış yapılsın mı?', 'Çıkış yap')) logout(); };
}

// ---------- sesli / görüntülü arama ----------
// Ses ve görüntü WebRTC ile doğrudan cihazdan cihaza gider; Firestore yalnızca bağlantı bilgisini taşır (calls/{id}).
const AramaPlugin = registerPlugin('Arama');
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
// TURN (aktarma) sunucusu config/turn belgesinden okunur: { apiUrl } ya da { urls, username, credential }.
// Belge yoksa yalnızca STUN kullanılır; mobil veride bazı aramalar bağlanamayabilir.
let iceAt = 0;
async function loadIce() {
  if (Date.now() - iceAt < 6 * 3600e3) return;
  const d = (await getDoc(doc(db, 'config', 'turn'))).data();
  let list = [];
  if (d?.apiUrl) {
    const r = await fetch(String(d.apiUrl).trim());
    if (!r.ok) throw new Error('TURN HTTP ' + r.status);
    const j = await r.json();
    list = [].concat(Array.isArray(j) ? j : j.iceServers || []);
  } else if (d?.urls) list = [{ urls: String(d.urls).split(/[\s,]+/).filter(Boolean), username: d.username || '', credential: d.credential || '' }];
  ICE.iceServers = [ICE.iceServers[0], ...list.filter((x) => x?.urls)];
  iceAt = Date.now();
}
const iceReady = () => Promise.race([loadIce().catch((e) => console.log('[Lenger] TURN', e?.message)), new Promise((r) => setTimeout(r, 2500))]);
const RING_MS = 45000;
let CALL = null;
const nat = (m, a = {}) => (NATIVE ? AramaPlugin[m](a).catch(() => {}) : Promise.resolve());

function listenCalls() {
  const q = query(collection(db, 'calls'), where('callee', '==', uid()), where('status', '==', 'ringing'));
  S.unsubCalls = onSnapshot(q, (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { nat('gelenIptal', { callId: ch.doc.id }); continue; }
      if (ch.type === 'added' && !ch.doc.metadata.hasPendingWrites) onIncoming({ id: ch.doc.id, ...ch.doc.data() });
    }
  }, (e) => console.log('[Lenger] arama dinleyicisi', e));
}

function onIncoming(d) {
  const age = Date.now() - ms(d.createdAt);
  const ref = doc(db, 'calls', d.id);
  if (CALL?.id === d.id) return;
  if (age > RING_MS + 15000) { updateDoc(ref, { status: 'missed' }).catch(() => {}); return; }
  if (CALL) { updateDoc(ref, { status: 'busy' }).catch(() => {}); return; }
  CALL = { id: d.id, ref, role: 'callee', chatId: d.chatId, peer: d.caller, peerName: d.callerName, video: !!d.video, offer: d.offer,
    state: 'incoming', unsubs: [], pendingIce: [], outIce: [], facing: 'user', speaker: !!d.video };
  fetchUser(d.caller);
  watchCallDoc();
  showCallUI();
  CALL.ringT = setTimeout(() => { if (CALL?.id === d.id && CALL.state === 'incoming') endCall(null, 'Cevapsız arama'); }, Math.max(5000, RING_MS - age + 5000));
  if (S.fg) ringIncoming(); else nat('gelenBildir', { callId: d.id, ad: d.callerName || 'Lenger', video: !!d.video });
}

async function openIncomingById(callId, answer) {
  if (CALL?.id === callId) { if (answer) acceptCall(); return; }
  try {
    const s = await getDoc(doc(db, 'calls', callId));
    const d = s.exists() ? { id: s.id, ...s.data() } : null;
    if (!d || d.status !== 'ringing' || d.callee !== uid()) { toast('Arama sona erdi.'); nat('bitir'); return; }
    onIncoming(d);
    if (answer && CALL?.id === callId) acceptCall();
  } catch { toast('Arama açılamadı.'); }
}

async function getMedia(video, facing = 'user') {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (!video) return navigator.mediaDevices.getUserMedia({ audio });
  try {
    return await navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch {
    toast('Kamera açılamadı, sesli devam ediliyor.');
    return navigator.mediaDevices.getUserMedia({ audio });
  }
}

function makePC(c) {
  const pc = new RTCPeerConnection(ICE);
  c.pc = pc;
  c.local.getTracks().forEach((t) => pc.addTrack(t, c.local));
  c.remote = new MediaStream();
  $('#rv').srcObject = c.remote;
  pc.ontrack = (e) => {
    c.remote.addTrack(e.track);
    const v = $('#rv'); v.srcObject = c.remote; v.play().catch(() => {});
    e.track.onunmute = () => updateCallUI();
    updateCallUI();
  };
  const side = c.role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  pc.onicecandidate = (e) => {
    if (!e.candidate) return;
    const j = e.candidate.toJSON();
    if (c.docReady) addDoc(collection(db, 'calls', c.id, side), j).catch(() => {});
    else c.outIce.push(j);
  };
  pc.onconnectionstatechange = () => {
    if (CALL !== c) return;
    const st = pc.connectionState;
    if (st === 'connected') {
      clearTimeout(c.discT); c.discT = null;
      if (!c.connectedAt) { c.connectedAt = Date.now(); c.state = 'active'; stopRing(); c.timer = setInterval(updateCallUI, 1000); }
      c.weak = false; updateCallUI();
    } else if (st === 'disconnected') {
      c.weak = true; updateCallUI();
      clearTimeout(c.discT); c.discT = setTimeout(() => { if (CALL === c) endCall('ended', 'Bağlantı koptu'); }, 15000);
    } else if (st === 'failed') {
      endCall('ended', c.connectedAt ? 'Bağlantı koptu' : 'Bağlantı kurulamadı (ağ engelliyor olabilir)');
    }
  };
  // Arayan için arama belgesi henüz yok: dinleyici kurallarca reddedilip ölmesin diye setDoc sonrasına bırakılır.
  if (c.role === 'callee') listenIce(c, 'callerCandidates');
  return pc;
}
function flushOutIce(c) {
  const side = c.role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  c.outIce.splice(0).forEach((j) => addDoc(collection(db, 'calls', c.id, side), j).catch(() => {}));
}
function listenIce(c, side) {
  c.unsubs.push(onSnapshot(collection(db, 'calls', c.id, side), (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.type !== 'added') continue;
      const cand = ch.doc.data();
      if (c.pc?.remoteDescription) c.pc.addIceCandidate(cand).catch(() => {});
      else c.pendingIce.push(cand);
    }
  }, () => {}));
}
function flushInIce(c) { c.pendingIce.splice(0).forEach((x) => c.pc.addIceCandidate(x).catch(() => {})); }

function watchCallDoc() {
  const c = CALL;
  c.unsubs.push(onSnapshot(c.ref, (s) => {
    if (CALL !== c) return;
    const d = s.data(); if (!d) return;
    if (c.role === 'caller' && d.answer && !c.answered) {
      c.answered = true; c.state = 'connecting'; stopRing(); updateCallUI();
      c.pc.setRemoteDescription(d.answer).then(() => flushInIce(c)).catch((e) => endCall('ended', 'Bağlantı kurulamadı: ' + e.message));
    }
    const ends = { ended: 'Arama sona erdi', rejected: 'Arama reddedildi', busy: 'Meşgul', missed: 'Cevapsız arama' };
    if (ends[d.status] && !(c.role === 'callee' && d.status === 'missed' && c.state !== 'incoming')) endCall(null, ends[d.status], d.status);
  }, () => {}));
}

async function startCall(chatId, video) {
  if (CALL) { toast('Zaten bir aramadasın.'); return; }
  const ch = S.chats.get(chatId);
  if (!ch || ch.type === 'group') return;
  const peer = otherOf(ch);
  if (peer === uid()) { toast('Kendini arayamazsın.'); return; }
  if (S.blocked.has(peer)) { toast('Bu kişiyi engelledin.'); return; }
  if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Bu cihaz aramayı desteklemiyor.'); return; }
  const c = CALL = { role: 'caller', chatId, peer, peerName: chatTitle(ch), video, state: 'outgoing', unsubs: [], pendingIce: [], outIce: [], facing: 'user', speaker: video };
  showCallUI();
  try { c.local = await getMedia(video); }
  catch { toast('Mikrofon izni verilmedi.'); endCall(null); return; }
  if (CALL !== c) { c.local.getTracks().forEach((t) => t.stop()); return; }
  c.video = c.local.getVideoTracks().length > 0;
  attachLocal(c);
  nat('basla', { video: c.video });
  try {
    await iceReady();
    if (CALL !== c) return;
    c.ref = doc(collection(db, 'calls')); c.id = c.ref.id;
    const pc = makePC(c);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    if (CALL !== c) return;
    await setDoc(c.ref, {
      chatId, caller: uid(), callee: peer, callerName: S.me?.name || '', video: c.video,
      status: 'ringing', offer: { type: offer.type, sdp: offer.sdp }, createdAt: serverTimestamp(),
    });
    c.docReady = true;
    if (CALL !== c) { updateDoc(c.ref, { status: 'ended' }).catch(() => {}); return; }
    listenIce(c, 'calleeCandidates');
    flushOutIce(c);
    watchCallDoc();
    startRing('out');
    c.ringT = setTimeout(() => { if (CALL === c && c.state === 'outgoing') endCall('missed', 'Cevap yok'); }, RING_MS);
    updateCallUI();
  } catch (e) { endCall(null, e?.code === 'permission-denied' ? 'Bu kişi aranamıyor' : 'Arama başlatılamadı: ' + errText(e)); }
}

async function acceptCall() {
  const c = CALL;
  if (!c || c.role !== 'callee' || c.state !== 'incoming') return;
  c.state = 'connecting'; stopRing(); clearTimeout(c.ringT);
  nat('gelenIptal', { callId: c.id });
  updateCallUI();
  try { c.local = await getMedia(c.video); }
  catch { toast('Mikrofon izni verilmedi.'); endCall('rejected'); return; }
  if (CALL !== c) { c.local.getTracks().forEach((t) => t.stop()); return; }
  attachLocal(c);
  nat('basla', { video: c.video });
  try {
    c.docReady = true;
    await iceReady();
    if (CALL !== c) return;
    const pc = makePC(c);
    await pc.setRemoteDescription(c.offer);
    flushInIce(c);
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await updateDoc(c.ref, { answer: { type: ans.type, sdp: ans.sdp }, status: 'accepted', acceptedAt: serverTimestamp() });
    updateCallUI();
  } catch (e) { endCall('ended', 'Bağlanılamadı: ' + errText(e)); }
}

function endCall(writeStatus, reason = '', remoteStatus = '') {
  const c = CALL; if (!c) return;
  CALL = null;
  clearTimeout(c.ringT); clearInterval(c.timer); clearTimeout(c.discT);
  stopRing();
  c.unsubs.forEach((u) => { try { u(); } catch { /* yoksay */ } });
  try { c.pc?.close(); } catch { /* yoksay */ }
  c.local?.getTracks().forEach((t) => t.stop());
  if (writeStatus && c.ref && (c.docReady || c.role === 'callee')) updateDoc(c.ref, { status: writeStatus, endedAt: serverTimestamp() }).catch(() => {});
  // Arama kaydını arayan taraf sohbete yazar
  if (c.role === 'caller' && c.docReady) {
    const kind = c.video ? 'görüntülü' : 'sesli';
    const dur = c.connectedAt ? Math.round((Date.now() - c.connectedAt) / 1000) : 0;
    const done = !!c.connectedAt;
    sendMessage(c.chatId, { type: 'call', video: !!c.video, status: done ? 'done' : (remoteStatus || writeStatus || 'missed'), dur,
      text: done ? `${c.video ? '📹' : '📞'} ${kind[0].toLocaleUpperCase('tr-TR') + kind.slice(1)} arama · ${fmtDur(dur)}` : `${c.video ? '📹' : '📞'} Cevapsız ${kind} arama` });
  }
  nat('bitir');
  if (c.id) nat('gelenIptal', { callId: c.id });
  releaseWake();
  const el = $('#call');
  if (reason) { const st = $('#cstat'); if (st) st.textContent = reason; el.classList.add('ending'); }
  setTimeout(() => {
    if (CALL) return;   // bu arada yeni arama başladıysa dokunma
    el.classList.remove('show', 'ending');
    el.innerHTML = '';
  }, reason ? 1300 : 0);
}

function attachLocal(c) {
  const lv = $('#lv');
  lv.srcObject = c.local; lv.play().catch(() => {});
  updateCallUI();
  holdWake();
}

// --- arama ekranı ---
function showCallUI() {
  const c = CALL, el = $('#call');
  const name = c.peerName || userName(c.peer);
  el.className = 'show';
  el.innerHTML = `<video id="rv" autoplay playsinline></video><video id="lv" autoplay playsinline muted></video>
    <div class="cinfo">${avatar(name, c.peer, false, 'xl', photoOf(c.peer))}<div class="cname">${esc(name)}</div><div id="cstat" class="cstat"></div></div>
    <div class="cbtns">
      <button class="cb" id="cbmute" aria-label="Mikrofon">${icon('mic')}</button>
      <button class="cb vonly" id="cbcam" aria-label="Kamera">${icon('video')}</button>
      <button class="cb vonly" id="cbflip" aria-label="Kamerayı çevir">${icon('flip')}</button>
      <button class="cb" id="cbspk" aria-label="Hoparlör">${icon('speaker')}</button>
      <button class="cb red" id="cbend" aria-label="Kapat">${icon('hangup')}</button>
    </div>
    <div class="cbtns incoming">
      <button class="cb red big" id="cbrej" aria-label="Reddet">${icon('hangup')}</button>
      <button class="cb green big" id="cbacc" aria-label="Cevapla">${icon(c.video ? 'video' : 'phone')}</button>
    </div>`;
  $('#cbend').onclick = () => { const k = CALL; if (!k) return; endCall(k.state === 'outgoing' ? (k.docReady ? 'missed' : null) : 'ended', 'Arama sona erdi'); };
  $('#cbrej').onclick = () => endCall('rejected');
  $('#cbacc').onclick = acceptCall;
  $('#cbmute').onclick = () => { const k = CALL; if (!k?.local) return; k.muted = !k.muted; k.local.getAudioTracks().forEach((t) => (t.enabled = !k.muted)); updateCallUI(); };
  $('#cbcam').onclick = () => { const k = CALL; if (!k?.local) return; k.camOff = !k.camOff; k.local.getVideoTracks().forEach((t) => (t.enabled = !k.camOff)); updateCallUI(); };
  $('#cbflip').onclick = flipCamera;
  $('#cbspk').onclick = () => { const k = CALL; if (!k) return; k.speaker = !k.speaker; nat('hoparlor', { acik: k.speaker }); updateCallUI(); };
  $('#lv').onclick = () => el.classList.toggle('swap');
  updateCallUI();
}

function updateCallUI() {
  const c = CALL, el = $('#call'); if (!c || !el) return;
  const remoteVideo = c.remote?.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);
  el.classList.toggle('isvideo', !!c.video);
  el.classList.toggle('hasremote', !!remoteVideo && c.state === 'active');
  el.classList.toggle('haslocal', !!c.video && !!c.local && !c.camOff);
  el.dataset.state = c.state;
  const st = $('#cstat');
  if (st) st.textContent = c.weak ? 'Bağlantı zayıf…'
    : c.state === 'incoming' ? (c.video ? 'Görüntülü arama' : 'Sesli arama')
      : c.state === 'outgoing' ? (c.docReady ? 'Çalıyor…' : 'Aranıyor…')
        : c.state === 'connecting' ? 'Bağlanıyor…'
          : fmtDur((Date.now() - c.connectedAt) / 1000);
  const set = (id, on, ic) => { const b = $(id); if (!b) return; b.classList.toggle('on', on); if (ic) b.innerHTML = icon(ic); };
  set('#cbmute', !!c.muted, c.muted ? 'micoff' : 'mic');
  set('#cbcam', !!c.camOff, c.camOff ? 'videooff' : 'video');
  set('#cbspk', !!c.speaker);
}

async function flipCamera() {
  const c = CALL; if (!c?.local || !c.pc) return;
  const old = c.local.getVideoTracks()[0]; if (!old) return;
  const facing = c.facing === 'user' ? 'environment' : 'user';
  try {
    old.stop();
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
    const nt = s.getVideoTracks()[0];
    nt.enabled = !c.camOff;
    const sender = c.pc.getSenders().find((x) => x.track?.kind === 'video' || x.track === old);
    await sender?.replaceTrack(nt);
    c.local.removeTrack(old); c.local.addTrack(nt);
    c.facing = facing;
    $('#lv').classList.toggle('back', facing === 'environment');
  } catch { toast('Kamera değiştirilemedi.'); }
}

// --- zil sesleri ---
let ringCtx = null, ringI = null;
function ringIncoming() {
  if (NATIVE) { nat('zil', { acik: true }); return; }
  startRing('in');
}
function startRing(kind) {
  stopRing();
  try { ringCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const ctx = ringCtx;
  const beep = (f, at, dur, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.03);
    g.gain.setValueAtTime(vol, at + dur - 0.06); g.gain.linearRampToValueAtTime(0, at + dur);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + dur);
  };
  const cycle = () => {
    if (ringCtx !== ctx) return;
    const t = ctx.currentTime + 0.05;
    if (kind === 'in') { [0, 0.22, 0.44, 0.66].forEach((d, i) => beep(i % 2 ? 660 : 880, t + d, 0.18, 0.2)); navigator.vibrate?.([500, 300, 500]); }
    else { beep(425, t, 1.0, 0.07); }
  };
  cycle();
  ringI = setInterval(cycle, kind === 'in' ? 2500 : 4000);
}
function stopRing() {
  clearInterval(ringI); ringI = null;
  if (ringCtx) { ringCtx.close().catch(() => {}); ringCtx = null; }
  navigator.vibrate?.(0);
  nat('zil', { acik: false });
}

let wakeLock = null;
async function holdWake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* yoksay */ } }
function releaseWake() { try { wakeLock?.release(); } catch { /* yoksay */ } wakeLock = null; }

// ---------- bildirimler ----------
let notifReady = false;
async function initNotifications(ask = false) {
  if (!NATIVE || (notifReady && !ask)) return;
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    if (!notifReady) {
      await LocalNotifications.createChannel({ id: 'mesajlar', name: 'Mesajlar', description: 'Yeni mesajlar', importance: 5, visibility: 1, vibration: true });
      LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
        const id = a.notification?.extra?.chatId;
        if (id && S.chats.has(id)) openChat(id);
      });
    }
    notifReady = true;
  } catch { /* yoksay */ }
}

function notifId(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2147483000; }

function maybeNotify(c) {
  const lm = c.lastMessage;
  if (!lm || lm.senderId === uid()) return;
  const t = ms(c.updatedAt);
  if (t <= S.startedAt || t <= (S.notified.get(c.id) || 0)) return;
  if (ms(c.reads?.[uid()]) >= t) return;
  S.notified.set(c.id, t);
  if (S.fg && S.openChat === c.id) return;
  if (isMuted(c.id) || (S.fg && KL.locked) || (c.type !== 'group' && S.blocked.has(otherOf(c)))) return;
  const title = c.type === 'group' ? c.name : (lm.senderName || chatTitle(c));
  const body = (c.type === 'group' && !lm.system ? `${lm.senderName || ''}: ` : '') + previewText(lm);
  if (S.fg) { if (cur().route !== 'list') toast(`${title}: ${body}`); return; }
  const nbody = previewOn() ? body : 'Yeni mesaj';
  if (!NATIVE || !notifOn() || bgOn()) return;   // arka plan servisi açıksa bildirimi o gösterir
  LocalNotifications.schedule({
    notifications: [{ id: notifId(c.id), title, body: nbody, channelId: 'mesajlar', smallIcon: 'ic_stat_lenger', iconColor: '#2FB866', extra: { chatId: c.id } }],
  }).catch(() => {});
}

// ---------- durumlar (24 saatlik hikâyeler) ----------
// statuses/{sahip}/items/{id}: { uid, name, type: text|image|video, text, bg, image, w, h, dur, mime, full, parts, at, exp }
// Yalnızca birebir sohbeti olan kişiler görebilir (firestore.rules). Görenler: items/{id}/views/{uid}.
const STATUS_TTL = 24 * 3600 * 1000;
const STATUS_VIDEO_MAX = 16 * 1024 * 1024;
const STATUS_BG = ['#1c5480', '#1f6a3e', '#5b2f9a', '#8a3a2c', '#9a6a12', '#263238'];
const SS = { subs: new Map(), items: new Map(), seen: new Set(JSON.parse(localStorage.getItem('lenger.gorulen') || '[]')), cleaned: false, retry: new Map() };
const saveSeen = () => localStorage.setItem('lenger.gorulen', JSON.stringify([...SS.seen].slice(-600)));
const liveItems = (owner) => (SS.items.get(owner) || []).filter((x) => (x.exp || 0) > Date.now());
const statusContacts = () => [...new Set([...S.chats.values()].filter((c) => c.type !== 'group').map(otherOf).filter((x) => x && x !== uid() && !S.blocked.has(x)))];

function syncStatusSubs() {
  if (!uid()) return;
  const want = new Set([uid(), ...statusContacts()]);
  for (const [o, un] of SS.subs) if (!want.has(o)) { un(); SS.subs.delete(o); SS.items.delete(o); }
  for (const o of want) {
    if (SS.subs.has(o) || (SS.retry.get(o) || 0) > Date.now()) continue;
    const q = query(collection(db, 'statuses', o, 'items'), where('exp', '>', Date.now()));
    SS.subs.set(o, onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, owner: o, ...d.data({ serverTimestamps: 'estimate' }) }))
        .sort((a, b) => ms(a.at) - ms(b.at));
      SS.items.set(o, list);
      if (o !== uid()) fetchUser(o);
      renderStories();
    }, (e) => {
      // İzin yok (engellenmiş olabilir): 10 dk sonra yeniden dene
      console.log('[Lenger] durum dinleyicisi', e?.code);
      SS.subs.delete(o); SS.items.delete(o); SS.retry.set(o, Date.now() + 600e3); renderStories();
    }));
  }
  if (!SS.cleaned) { SS.cleaned = true; cleanMyStatuses(); }
  renderStories();
}
function stopStatuses() {
  for (const un of SS.subs.values()) un();
  SS.subs.clear(); SS.items.clear(); SS.retry.clear(); SS.cleaned = false;
  closeStory();
}

// Süresi dolmuş kendi durumlarımı (ve video parçalarını) sil
async function cleanMyStatuses() {
  try {
    const snap = await getDocs(query(collection(db, 'statuses', uid(), 'items'), where('exp', '<=', Date.now())));
    for (const d of snap.docs) await deleteStatus({ id: d.id, owner: uid(), ...d.data() }, true);
  } catch { /* kurallar yayınlanmamış olabilir */ }
}

async function deleteStatus(it, quiet = false) {
  try {
    const b = writeBatch(db);
    const views = await getDocs(collection(db, 'statuses', uid(), 'items', it.id, 'views')).catch(() => null);
    views?.docs.forEach((v) => b.delete(v.ref));
    for (let i = 0; i < (it.parts || 0); i++) b.delete(doc(db, 'statuses', uid(), 'parts', `${it.full}_${i}`));
    b.delete(doc(db, 'statuses', uid(), 'items', it.id));
    await b.commit();
    if (!quiet) toast('Durum silindi.');
  } catch (e) { if (!quiet) toast('Silinemedi: ' + errText(e)); }
}

function storyOwners() {
  return statusContacts().filter((o) => liveItems(o).length)
    .map((o) => { const it = liveItems(o); return { o, unseen: it.some((x) => !SS.seen.has(x.id)), last: ms(it[it.length - 1].at) }; })
    .sort((a, b) => (b.unseen - a.unseen) || (b.last - a.last));
}

function renderStories() {
  const box = $('#stories'); if (!box || !uid()) return;
  const mine = liveItems(uid());
  const others = storyOwners();
  const ring = (cls, inner) => `<div class="sring ${cls}">${inner}</div>`;
  box.innerHTML = `<div class="story" id="st_me">${ring(mine.length ? 'seen mine' : 'none', avatar(S.me?.name || '', uid(), false, '', S.me?.photo))}
      <span class="splus" id="st_add">${icon('plus')}</span><span class="slabel">Durumum</span></div>`
    + others.map(({ o, unseen }) => `<div class="story" data-o="${esc(o)}">${ring(unseen ? 'unseen' : 'seen', avatar(userName(o), o, false, '', photoOf(o)))}
      <span class="slabel">${esc(userName(o).split(' ')[0])}</span></div>`).join('');
  $('#st_add').onclick = (e) => { e.stopPropagation(); addStatusSheet(); };
  $('#st_me').onclick = () => (mine.length ? openStory([uid()], 0) : addStatusSheet());
  const order = others.map((x) => x.o);
  $$('.story[data-o]', box).forEach((el) => (el.onclick = () => openStory(order, order.indexOf(el.dataset.o))));
}

// ---- durum ekleme ----
function addStatusSheet() {
  openSheet(`<div class="sheettitle">Durum paylaş</div>
    <p class="muted shint">24 saat sonra kendiliğinden silinir. Birebir sohbetin olan kişiler görebilir.</p>
    <button class="sitem" id="sttext">${icon('text')}<span>Metin yaz</span></button>
    <button class="sitem" id="stpcam">${icon('camera')}<span>Fotoğraf çek</span></button>
    <button class="sitem" id="stpgal">${icon('image')}<span>Galeriden fotoğraf</span></button>
    <button class="sitem" id="stvcam">${icon('video')}<span>Video çek</span></button>
    <button class="sitem" id="stvgal">${icon('video')}<span>Galeriden video</span></button>`);
  const onPhoto = (url) => statusPhoto(url), onVideo = (url) => statusVideo(url);
  $('#sttext').onclick = textStatusSheet;
  $('#stpcam').onclick = () => { closeOverlays(); NATIVE ? getPhoto('camera', onPhoto) : pickPhotoWeb(onPhoto); };
  $('#stpgal').onclick = () => { closeOverlays(); NATIVE ? getPhoto('gallery', onPhoto) : pickPhotoWeb(onPhoto); };
  $('#stvcam').onclick = () => { closeOverlays(); getVideo('camera', onVideo); };
  $('#stvgal').onclick = () => { closeOverlays(); getVideo('gallery', onVideo); };
}

function textStatusSheet() {
  let bg = STATUS_BG[0];
  openSheet(`<div class="sheettitle">Metin durumu</div>
    <div class="tstat" id="tsprev" style="background:${bg}"><textarea id="tstxt" maxlength="500" placeholder="Bir şey yaz…"></textarea></div>
    <div class="tscolors">${STATUS_BG.map((c, i) => `<button class="tsc ${i ? '' : 'on'}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>
    <div class="sbtns"><button class="btn ghost" id="cno">Vazgeç</button><button class="btn primary" id="cok">Paylaş</button></div>`);
  setTimeout(() => $('#tstxt')?.focus(), 80);
  $$('.tsc').forEach((b) => (b.onclick = () => { bg = b.dataset.c; $('#tsprev').style.background = bg; $$('.tsc').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#cno').onclick = closeOverlays;
  $('#cok').onclick = () => {
    const text = $('#tstxt').value.trim();
    if (!text) { toast('Bir şey yaz.'); return; }
    closeOverlays();
    postStatus({ type: 'text', text, bg });
  };
}

function captionSheet(preview, onOk) {
  openSheet(`<div class="sheettitle">Durum paylaş</div>
    <img class="stprev" src="${esc(preview)}" alt="">
    <div class="form"><input id="stcap" maxlength="300" placeholder="Açıklama ekle (isteğe bağlı)"></div>
    <div class="sbtns"><button class="btn ghost" id="cno">Vazgeç</button><button class="btn primary" id="cok">Paylaş</button></div>`);
  $('#cno').onclick = closeOverlays;
  $('#cok').onclick = () => { const t = $('#stcap').value.trim(); closeOverlays(); onOk(t); };
}

async function statusPhoto(url) {
  try {
    const img = await loadImage(url);
    const p = compressImg(img, 1600, 0.88, 900_000);
    captionSheet(p.data, (text) => postStatus({ type: 'image', image: p.data, w: p.w, h: p.h, text }));
  } catch (e) { toast('Fotoğraf hazırlanamadı: ' + errText(e)); }
}

async function statusVideo(url) {
  toast('Video hazırlanıyor…', 60000);
  try {
    const v = await prepVideo(url, STATUS_VIDEO_MAX);
    toast('Video hazır.', 1200);
    captionSheet(v.thumb, async (text) => {
      const ref = doc(collection(db, 'statuses', uid(), 'items'));
      try {
        const n = await writeParts(['statuses', uid(), 'parts'], ref.id, v.data, (p) => toast(`Durum yükleniyor… %${Math.round(p * 100)}`, 60000));
        cacheFull(ref.id, v.data);
        await postStatus({ type: 'video', image: v.thumb, w: v.w, h: v.h, dur: v.dur, mime: v.mime, full: ref.id, parts: n, text }, ref);
      } catch (e) { toast('Durum paylaşılamadı: ' + errText(e), 4000); }
    });
  } catch (e) { toast('Video hazırlanamadı: ' + errText(e), 5000); }
}

async function postStatus(data, ref = null) {
  ref = ref || doc(collection(db, 'statuses', uid(), 'items'));
  try {
    await setDoc(ref, { ...data, uid: uid(), name: S.me?.name || '', at: serverTimestamp(), exp: Date.now() + STATUS_TTL });
    toast('Durumun paylaşıldı.');
  } catch (e) { toast('Durum paylaşılamadı: ' + errText(e), 4000); }
}

// ---- durum izleyici ----
const ST = { drafts: new Map(), order: [], oi: 0, ii: 0, t0: 0, dur: 5000, paused: false, raf: 0, el: null, url: null, pausedAt: 0 };
const agoText = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'şimdi' : m < 60 ? `${m} dk önce` : `${Math.floor(m / 60)} sa önce`; };

function openStory(order, oi, ii = null) {
  if (!order.length || oi < 0) return;
  let el = $('#story');
  if (!el) { el = document.createElement('div'); el.id = 'story'; document.body.appendChild(el); }
  Object.assign(ST, { order, oi, ii: 0, el });
  // Başkasının durumlarında ilk görülmemişten başla
  const items = liveItems(order[oi]);
  if (ii !== null) ST.ii = ii;
  else if (order[oi] !== uid()) { const k = items.findIndex((x) => !SS.seen.has(x.id)); if (k > 0) ST.ii = k; }
  el.classList.add('show');
  showStoryItem();
}

// Sohbetteki "durum" alıntısına dokununca durumu aç (süresi dolmadıysa)
function openStatusById(owner, id) {
  const i = liveItems(owner).findIndex((x) => x.id === id);
  if (i < 0) { toast('Bu durum artık görüntülenemiyor.'); return; }
  openStory([owner], 0, i);
}

function closeStory() {
  cancelAnimationFrame(ST.raf);
  const el = $('#story'); if (!el) return;
  el.querySelector('video')?.pause();
  el.classList.remove('show'); el.innerHTML = '';
  if (ST.url) { URL.revokeObjectURL(ST.url); ST.url = null; }
  renderStories();
}

function storyStep(d) {
  const items = liveItems(ST.order[ST.oi]);
  ST.ii += d;
  if (ST.ii < 0) {
    if (ST.oi > 0) { ST.oi--; ST.ii = liveItems(ST.order[ST.oi]).length - 1; } else ST.ii = 0;
  } else if (ST.ii >= items.length) {
    ST.oi++; ST.ii = 0;
    if (ST.oi >= ST.order.length) { closeStory(); return; }
  }
  showStoryItem();
}

function storyPause() { if (!ST.paused) { ST.paused = true; ST.pausedAt = performance.now(); ST.el?.querySelector('video')?.pause(); } }
function storyResume() {
  if (!ST.paused || ST.el?.querySelector('.vload')) return;   // video hâlâ yükleniyorsa beklemeye devam
  ST.paused = false; ST.t0 += performance.now() - ST.pausedAt;
  ST.el?.querySelector('video')?.play().catch(() => {});
}

function showStoryItem() {
  cancelAnimationFrame(ST.raf);
  if (ST.url) { URL.revokeObjectURL(ST.url); ST.url = null; }
  const owner = ST.order[ST.oi];
  const items = liveItems(owner);
  const it = items[ST.ii];
  if (!it) { closeStory(); return; }
  const mine = owner === uid();
  const el = ST.el;
  let body;
  if (it.type === 'text') body = `<div class="sttext" style="background:${esc(it.bg || STATUS_BG[0])}"><div>${esc(it.text)}</div></div>`;
  else body = `<img class="stmedia" src="${esc(it.image)}" alt="">${it.type === 'video' ? '<div class="vload">Video yükleniyor…</div>' : ''}`;
  const cap = it.text && it.type !== 'text' ? `<div class="scap">${esc(it.text)}</div>` : '';
  el.innerHTML = `<div class="sbars">${items.map((_, i) => `<div class="sbar"><div class="sfill" style="width:${i < ST.ii ? 100 : 0}%"></div></div>`).join('')}</div>
    <div class="shead">${avatar(userName(owner, it.name), owner, false, 'sm', mine ? S.me?.photo : photoOf(owner))}
      <div class="shtext"><div class="shname">${esc(mine ? 'Durumum' : userName(owner, it.name))}</div><div class="shtime">${agoText(ms(it.at))}</div></div>
      ${it.type !== 'text' ? `<button class="ibtn vbtn" id="stdl" aria-label="Galeriye kaydet">${icon('download')}</button>` : ''}
      ${mine ? `<button class="ibtn vbtn" id="stdel" aria-label="Sil">${icon('trash')}</button>` : ''}
      <button class="ibtn vbtn" id="stx" aria-label="Kapat">${icon('close')}</button></div>
    <div class="sbody">${body}${mine ? '' : cap}</div>
    ${mine ? cap : ''}
    ${mine ? `<button class="sviews" id="stviews">${icon('eye')}<span id="stvc">…</span></button>` : `<div class="srep" id="strep">
      <div class="sremo">${EMOJIS.map((e) => `<button type="button" class="emo" data-e="${e}">${e}</button>`).join('')}</div>
      <form class="srform" id="stform"><input id="stmsg" maxlength="2000" placeholder="Durumu yanıtla…" autocomplete="off" enterkeyhint="send">
        <button type="submit" class="sendbtn" aria-label="Gönder">${icon('send')}</button></form></div>`}
    <div class="snav l" id="stl"></div><div class="snav r" id="str"></div>`;
  $('#stx').onclick = closeStory;
  const dl = $('#stdl');
  if (dl) dl.onclick = () => { storyPause(); saveMedia(null, it, ['statuses', owner, 'parts']).finally(storyResume); };
  const del = $('#stdel');
  if (del) del.onclick = async () => {
    storyPause();
    if (await confirmSheet('Bu durum silinsin mi?', 'Sil')) { closeStory(); deleteStatus(it); } else storyResume();
  };
  if (mine) loadViews(it); else setupStoryReply(it);
  // dokun: sol/sağ geç; basılı tut: duraklat
  for (const [id, d] of [['#stl', -1], ['#str', 1]]) {
    const n = $(id); let down = 0, typing = false;
    n.onpointerdown = () => { typing = storyTyping(); if (typing) return; down = performance.now(); storyPause(); };
    n.onpointerup = () => { if (typing) { $('#stmsg')?.blur(); return; } const held = performance.now() - down > 250; ST.paused = true; storyResume(); if (!held) storyStep(d); };
    n.onpointercancel = () => storyResume();
  }
  if (!mine && !SS.seen.has(it.id)) {
    SS.seen.add(it.id); saveSeen();
    setDoc(doc(db, 'statuses', owner, 'items', it.id, 'views', uid()), { at: serverTimestamp(), name: S.me?.name || '' }).catch(() => {});
  }
  ST.paused = false;
  ST.dur = it.type === 'text' ? Math.min(10000, 4000 + (it.text || '').length * 40) : 6000;
  ST.t0 = performance.now();
  if (it.type === 'video') {
    ST.paused = true; ST.pausedAt = performance.now();   // video yüklenene kadar bekle
    const key = it.id;
    loadFull(null, it, ['statuses', owner, 'parts']).then((data) => {
      const cur = liveItems(ST.order[ST.oi])[ST.ii];
      if (!$('#story')?.classList.contains('show') || cur?.id !== key) return;
      ST.url = URL.createObjectURL(dataUrlToBlob(data));
      const v = document.createElement('video');
      v.src = ST.url; v.playsInline = true; v.className = 'stmedia';
      v.onloadedmetadata = () => { ST.dur = (isFinite(v.duration) && v.duration > 0 ? v.duration : (it.dur || 6)) * 1000; };
      v.onplaying = () => { if (storyTyping()) { v.pause(); ST.paused = true; ST.pausedAt = performance.now(); return; } ST.t0 = performance.now() - v.currentTime * 1000; if (!$('#sheetwrap').classList.contains('show')) ST.paused = false; };
      ST.el.querySelector('.vload')?.remove();
      ST.el.querySelector('.stmedia')?.replaceWith(v);
      v.play().catch(() => {});
    }).catch(() => { const l = ST.el.querySelector('.vload'); if (l) l.textContent = 'Video yüklenemedi'; });
  }
  const fill = el.querySelectorAll('.sfill')[ST.ii];
  const tick = () => {
    if (!$('#story')?.classList.contains('show')) return;
    if (!ST.paused) {
      const p = (performance.now() - ST.t0) / ST.dur;
      if (fill) fill.style.width = `${Math.min(100, p * 100)}%`;
      if (p >= 1) { storyStep(1); return; }
    }
    ST.raf = requestAnimationFrame(tick);
  };
  ST.raf = requestAnimationFrame(tick);
}

// ---- duruma yanıt: birebir sohbete, durumu alıntılayan normal bir mesaj olarak gider ----
const storyTyping = () => !!$('#stmsg') && document.activeElement === $('#stmsg');

function setupStoryReply(it) {
  const inp = $('#stmsg'), form = $('#stform');
  inp.value = ST.drafts.get(it.id) || '';
  inp.oninput = () => ST.drafts.set(it.id, inp.value);
  inp.onfocus = storyPause;
  inp.onblur = storyResume;
  // Düğmeye basınca klavye kapanıp durum ilerlemesin
  $$('#strep button').forEach((b) => (b.onmousedown = (e) => e.preventDefault()));
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = inp.value.trim();
    if (!text) return;
    ST.drafts.delete(it.id); inp.value = ''; inp.blur();
    replyToStatus(it, text);
  };
  $$('#strep .emo').forEach((b) => (b.onclick = () => { inp.blur(); replyToStatus(it, b.dataset.e); }));
}

async function replyToStatus(it, text) {
  const c = [...S.chats.values()].find((x) => x.type !== 'group' && otherOf(x) === it.owner);
  if (!c) { toast('Bu kişiyle sohbetin bulunamadı.'); return; }
  if (S.blocked.has(it.owner)) { toast('Bu kişiyi engelledin.'); return; }
  const replyTo = { status: true, id: it.id, senderId: it.owner, senderName: it.name || userName(it.owner, ''), type: it.type, text: String(it.text || '').slice(0, 160) };
  if (it.type !== 'text' && it.image) {
    try { replyTo.image = compressImg(await loadImage(it.image), 160, 0.7, 20_000).data; } catch { /* küçük resimsiz gönder */ }
  }
  if (!navigator.onLine) toast('Bağlantı gelince gönderilecek.');
  if (await sendMessage(c.id, { type: 'text', text, replyTo })) toast('Yanıtın gönderildi.', 1600);
}

async function loadViews(it) {
  try {
    const snap = await getDocs(collection(db, 'statuses', uid(), 'items', it.id, 'views'));
    const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => ms(b.at) - ms(a.at));
    const c = $('#stvc'); if (!c) return;
    c.textContent = String(list.length);
    $('#stviews').onclick = () => {
      storyPause();
      openSheet(`<div class="sheettitle">Görenler (${list.length})</div>${list.length ? list.map((v) => `<div class="row">${avatar(userName(v.uid, v.name), v.uid, false, 'sm', photoOf(v.uid))}
        <div class="rbody"><div class="rname">${esc(userName(v.uid, v.name))}</div><div class="rprev">${v.at ? `${fmtDay(ms(v.at))} ${fmtTime(ms(v.at))}` : ''}</div></div></div>`).join('')
        : '<p class="hint">Henüz kimse görmedi.</p>'}`);
      $('#sheetwrap').onclick = (e) => { if (e.target === $('#sheetwrap')) closeOverlays(); };
    };
  } catch { const c = $('#stvc'); if (c) c.textContent = '0'; }
}

// ---------- otomatik güncelleme ----------
// Sürüm bilgisi herkese açık "JARVIS surum" belgesindeki "lenger" alanında durur:
// "lenger": { "versionCode": 2, "version": "1.1", "notes": "...", "size": 123, "sha256": "...", "parts": ["driveId", ...] }
const UPD_URL = 'https://docs.google.com/document/d/1qK_mX04PPYaFVwXq5A6_AHXFAu4WK5O8BC2s2bhJJSY/export?format=txt';
const GuncellemePlugin = registerPlugin('Guncelleme');
const Upd = () => (NATIVE ? GuncellemePlugin : null);
let updBusy = false, updPending = null;

async function updCheck() {
  const g = Upd();
  if (!g) return { ok: false, error: 'Yalnızca telefonda çalışır' };
  const cur = await g.surum();
  const { text } = await g.oku({ url: UPD_URL + '&t=' + Date.now() });
  const raw = text.replace(/^﻿/, '').replace(/[“”]/g, '"').replace(/’/g, "'");
  const info = (JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) || {}).lenger || null;
  const newer = !!(info && info.parts?.length && Number(info.versionCode) > cur.versionCode);
  return { ok: true, cur, info, newer };
}

function offerUpdate(info) {
  openSheet(`<div class="sheettitle">Yeni sürüm: Lenger ${esc(info.version)}</div>
    ${info.notes ? `<p class="updnotes">${esc(info.notes)}</p>` : ''}
    <div class="updprog" id="updp"></div>
    <div class="sbtns"><button class="btn ghost" id="cno">Sonra</button><button class="btn primary" id="cok">Güncelle</button></div>`);
  $('#cno').onclick = closeOverlays;
  $('#cok').onclick = () => updInstall(info);
}

async function updInstall(info) {
  if (updBusy) return;
  const g = Upd();
  if (!(await g.kurulumIzni()).izin) {
    updPending = info;
    toast('"Bu kaynaktan yüklemeye izin ver"i açıp geri dön.', 4000);
    await g.izinAyari();
    return;
  }
  updBusy = true; updPending = null;
  const p = $('#updp');
  if (p) p.textContent = 'İndiriliyor…';
  $('#cok')?.setAttribute('disabled', '');
  const h = await g.addListener('ilerleme', (e) => { const el = $('#updp'); if (el) el.textContent = `İndiriliyor… %${e.pct}`; });
  try {
    await g.indirKur({ parts: info.parts, size: info.size || 0, sha256: info.sha256 || '' });
    const el = $('#updp'); if (el) el.textContent = 'İndirildi. Açılan ekranda "Güncelle"ye dokun.';
  } catch (e) {
    const el = $('#updp'); if (el) el.textContent = 'Güncelleme indirilemedi: ' + (e.message || e);
    $('#cok')?.removeAttribute('disabled');
  } finally {
    updBusy = false;
    try { h.remove(); } catch { /* yoksay */ }
  }
}

async function updAuto() {
  try { const r = await updCheck(); if (r.ok && r.newer) offerUpdate(r.info); }
  catch (e) { console.log('[Lenger] güncelleme denetimi başarısız', e); }
}

async function updManual(btn) {
  const st = $('#updst');
  st.textContent = 'Denetleniyor…'; btn.disabled = true;
  try {
    const r = await updCheck();
    if (!r.ok) st.textContent = r.error;
    else if (r.newer) { st.textContent = `Yeni sürüm ${r.info.version} bulundu.`; offerUpdate(r.info); }
    else st.textContent = `Sürüm ${r.cur.version}, güncel.`;
  } catch { st.textContent = 'Güncelleme sunucusuna ulaşılamadı.'; }
  btn.disabled = false;
}

// ---------- başlat ----------
async function boot() {
  if (NATIVE) {
    temaUygula();
    if (kilitSure() >= 0) { KilitPlugin.gizle({ acik: true }).catch(() => {}); kilitle(); kilitAc(); }
    App.addListener('backButton', () => { if (!back()) App.minimizeApp(); });
    App.addListener('appStateChange', ({ isActive }) => {
      S.fg = isActive;
      kilitDurum(isActive);
      if (S.user && S.me) setPresence(isActive);
      if (CALL?.state === 'incoming') {
        if (isActive) { nat('gelenIptal', { callId: CALL.id }); ringIncoming(); }
        else { stopRing(); nat('gelenBildir', { callId: CALL.id, ad: CALL.peerName || 'Lenger', video: !!CALL.video }); }
      }
      if (isActive) {
        markRead();
        checkPendingOpen();
        if (cur().route === 'settings') renderSettings.pil?.();
        if (updPending && !updBusy) Upd().kurulumIzni().then((r) => { if (r.izin) updInstall(updPending); });
        LocalNotifications.removeAllDeliveredNotifications?.().catch(() => {});
      }
    });
  } else {
    document.addEventListener('visibilitychange', () => { S.fg = !document.hidden; if (S.fg) markRead(); });
  }
  if (NATIVE) setTimeout(updAuto, 4000);
  window.addEventListener('lengerArama', () => { if (S.me) checkPendingOpen(); });
  // "yazıyor…" ve "çevrimiçi" yazılarının süresi dolunca güncellensin
  setInterval(() => {
    const r = cur().route;
    if (r === 'chat') {
      updateChatHeader();
      const old = S.msgs.filter(isExpired);
      if (old.length) { S.msgs = S.msgs.filter((m) => !isExpired(m)); renderMessages(); sweepMsgs(S.openChat, old); }
    }
    else if (r === 'list' && [...S.chats.values()].some((c) => c.typing && Object.keys(c.typing).some((k) => k !== uid()))) renderChatList();
  }, 2500);
  if (!configured) { reset('setup'); return; }
  reset('loading');
  onAuthStateChanged(auth, onAuth);
}
boot();
