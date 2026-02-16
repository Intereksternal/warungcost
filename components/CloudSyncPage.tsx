
import React, { useState, useEffect } from 'react';
import { Cloud, Save, Download, Trash2, Plus, RefreshCw, User, LogOut, CheckCircle2, History, AlertTriangle, HelpCircle, AlertOctagon, ExternalLink, ShieldAlert } from 'lucide-react';
import firebase from 'firebase/compat/app';
import { CloudSlot } from '../types';
import * as fb from '../services/firebaseService';

interface Props {
    user: firebase.User | null;
    onLogin: () => Promise<any>;
    onLogout: () => void;
    fullData: any;
    onRestore: (data: any) => void;
    notify: (msg: string) => void;
}

const CloudSyncPage: React.FC<Props> = ({ user, onLogin, onLogout, fullData, onRestore, notify }) => {
    const [slots, setSlots] = useState<CloudSlot[]>([]);
    const [loading, setLoading] = useState(false);
    const [newSlotName, setNewSlotName] = useState('');
    const [configStatus, setConfigStatus] = useState(fb.checkFirebaseConfig());
    const [loginError, setLoginError] = useState<string | null>(null);

    const refreshSlots = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const data = await fb.getCloudSlots(user.uid);
            // Sort: Auto first, then by date descending
            const sorted = data.sort((a: any, b: any) => {
                if (a.isAuto) return -1;
                if (b.isAuto) return 1;
                return new Date(b.lastSynced).getTime() - new Date(a.lastSynced).getTime();
            });
            setSlots(sorted as CloudSlot[]);
        } catch (e) {
            console.error(e);
            notify("Gagal memuat data cloud.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        refreshSlots();
    }, [user]);

    const handleLogin = async () => {
        setLoginError(null);
        try {
            await onLogin();
        } catch (e: any) {
            console.error("Login failed", e);
            if (e.message && e.message.startsWith('DOMAIN_UNAUTHORIZED:')) {
                const domain = e.message.split(':')[1];
                setLoginError(domain);
            } else if (e.message === 'ENV_UNSUPPORTED') {
                setLoginError('ENV_ERROR');
            } else {
                notify(e.message || "Gagal login.");
            }
        }
    };

    const handleCreateSlot = async () => {
        if (!user || !newSlotName.trim()) return;
        setLoading(true);
        try {
            const id = crypto.randomUUID();
            await fb.saveCloudSlot(user.uid, id, newSlotName, fullData);
            setNewSlotName('');
            notify("Slot cloud baru berhasil dibuat & disinkronisasi!");
            refreshSlots();
        } catch (e) {
            notify("Gagal membuat slot.");
        } finally {
            setLoading(false);
        }
    };

    const handleSyncToSlot = async (slot: CloudSlot) => {
        if (!user) return;
        if (!confirm(`Overwrite cloud slot "${slot.name}" dengan data lokal saat ini?`)) return;
        setLoading(true);
        try {
            await fb.saveCloudSlot(user.uid, slot.id, slot.name, fullData, slot.isAuto);
            notify("Data berhasil di-upload ke Cloud!");
            refreshSlots();
        } catch (e) {
            notify("Gagal sync.");
        } finally {
            setLoading(false);
        }
    };

    const handleRestoreFromSlot = async (slot: CloudSlot) => {
        if (!user) return;
        setLoading(true);
        try {
            const data = await fb.getCloudSlotData(user.uid, slot.id);
            if (data) {
                onRestore(data);
                notify("Data dari cloud siap di-restore (Cek conflict modal).");
            }
        } catch (e) {
            notify("Gagal download data.");
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteSlot = async (id: string) => {
        if (!user) return;
        if (!confirm("Hapus slot cloud ini permanen?")) return;
        setLoading(true);
        try {
            await fb.deleteCloudSlot(user.uid, id);
            notify("Slot dihapus.");
            refreshSlots();
        } catch (e) {
            notify("Gagal hapus.");
        } finally {
            setLoading(false);
        }
    };

    if (!configStatus.ok) {
        return (
            <div className="flex flex-col items-center justify-center h-[500px] text-center p-10 bg-[#161826] rounded-3xl border border-red-500/30">
                <AlertTriangle size={64} className="text-red-500 mb-4"/>
                <h2 className="text-2xl font-black text-white italic uppercase">KONFIGURASI FIREBASE DIPERLUKAN</h2>
                <p className="text-gray-400 mt-4 max-w-lg">
                    Fitur Cloud Sync membutuhkan setup Firebase. Silakan buka file <code>services/firebaseService.ts</code> dan masukkan konfigurasi project Anda.
                </p>
                <div className="mt-6 bg-black/50 p-4 rounded-xl text-left text-xs font-mono text-gray-300 border border-white/10 w-full max-w-lg overflow-auto">
                    {configStatus.error}
                </div>
            </div>
        );
    }

    if (!user) {
        const currentProjectId = fb.getFirebaseConfig().projectId;

        return (
            <div className="flex flex-col items-center justify-center h-[500px] animate-in fade-in">
                <div className="bg-[#161826] p-8 rounded-3xl border border-blue-500/30 text-center max-w-xl shadow-2xl transition-all">
                    {loginError ? (
                        <div className="text-left animate-in fade-in">
                             {loginError === 'ENV_ERROR' ? (
                                <>
                                    <div className="flex items-center gap-2 text-red-500 mb-4 justify-center">
                                        <ShieldAlert size={32} />
                                        <h2 className="text-xl font-black italic uppercase">ENVIRONMENT TIDAK DIDUKUNG</h2>
                                    </div>
                                    <div className="bg-black/50 p-4 rounded-xl border border-red-500/20 mb-6 text-sm text-gray-300">
                                        <p className="mb-4">Firebase Auth tidak dapat berjalan di lingkungan ini. Kemungkinan penyebab:</p>
                                        <ul className="list-disc list-inside space-y-2 text-xs text-gray-400">
                                            <li>Anda membuka file <b>index.html</b> langsung (protocol <code>file://</code>). Harap gunakan Local Server (<code>http://localhost</code>).</li>
                                            <li>Anda menggunakan <b>Private Window / Incognito</b> yang memblokir storage/cookies.</li>
                                            <li>Browser memblokir third-party cookies/storage.</li>
                                        </ul>
                                    </div>
                                    <button 
                                        onClick={() => setLoginError(null)}
                                        className="w-full bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl font-black uppercase text-xs transition-all"
                                    >
                                        KEMBALI
                                    </button>
                                </>
                             ) : (
                                <>
                                 <div className="flex items-center gap-2 text-red-500 mb-4 justify-center">
                                    <AlertTriangle size={32} />
                                    <h2 className="text-xl font-black italic uppercase">AKSES DOMAIN DITOLAK</h2>
                                 </div>
                                 
                                 <div className="bg-black/40 p-3 rounded-lg border border-white/10 mb-4">
                                    <div className="flex justify-between items-center">
                                        <p className="text-[10px] text-gray-500 font-bold uppercase">DOMAIN YANG ANDA PAKAI:</p>
                                        <p className="text-[11px] font-mono font-black bg-red-500 text-white px-2 py-0.5 rounded">
                                            {window.location.hostname}
                                        </p>
                                    </div>
                                 </div>

                                 <div className="bg-black/50 p-4 rounded-xl border border-blue-500/20 mb-6 max-h-[300px] overflow-y-auto custom-scrollbar">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-3">
                                        JIKA ANDA SUDAH MENAMBAHKAN DOMAIN DI FIREBASE CONSOLE TAPI MASIH ERROR:
                                    </p>
                                    
                                    <div className="space-y-4">
                                        <div className="flex gap-3 items-start bg-blue-500/5 p-2 rounded-lg border border-blue-500/10">
                                            <div className="text-blue-500 mt-0.5"><RefreshCw size={14}/></div>
                                            <div>
                                                <p className="text-[10px] font-bold text-blue-400 uppercase">SOLUSI 1: CLEAR CACHE / INCOGNITO</p>
                                                <p className="text-[10px] text-gray-400">Browser sering menyimpan status error. Coba buka App ini di <b>Incognito Mode</b> atau tekan Ctrl+Shift+R.</p>
                                            </div>
                                        </div>

                                        <div className="flex gap-3 items-start bg-orange-500/5 p-2 rounded-lg border border-orange-500/10">
                                            <div className="text-orange-500 mt-0.5"><ShieldAlert size={14}/></div>
                                            <div>
                                                <p className="text-[10px] font-bold text-orange-400 uppercase">SOLUSI 2: CEK API KEY RESTRICTION</p>
                                                <p className="text-[10px] text-gray-400">
                                                    Ini paling sering terjadi. Buka <a href="https://console.cloud.google.com/apis/credentials" target="_blank" className="text-orange-300 underline">Google Cloud Console</a> &gt; Credentials.
                                                    Klik API Key Anda. Jika "Application restrictions" aktif (HTTP Referrers), pastikan <b>{window.location.hostname}</b> ada di daftar atau matikan restriction sementara.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex gap-3 items-start bg-gray-500/5 p-2 rounded-lg border border-gray-500/10">
                                            <div className="text-gray-500 mt-0.5"><AlertOctagon size={14}/></div>
                                            <div>
                                                <p className="text-[10px] font-bold text-gray-400 uppercase">SOLUSI 3: PERIKSA PROJECT ID</p>
                                                <p className="text-[10px] text-gray-500">
                                                    Pastikan Anda mengedit project Firebase yang benar: <b>{currentProjectId}</b>.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                 </div>

                                 <div className="flex gap-2">
                                    <button 
                                        onClick={() => setLoginError(null)}
                                        className="flex-1 bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl font-black uppercase text-xs transition-all"
                                    >
                                        COBA LOGIN LAGI
                                    </button>
                                    <button 
                                        onClick={() => window.location.reload()}
                                        className="px-4 bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 py-3 rounded-xl font-black uppercase text-xs transition-all flex items-center gap-2"
                                        title="Reload Halaman"
                                    >
                                        <RefreshCw size={14}/> RELOAD
                                    </button>
                                 </div>
                                </>
                             )}
                        </div>
                    ) : (
                        <>
                            <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-500">
                                <Cloud size={40}/>
                            </div>
                            <h2 className="text-2xl font-black text-white italic uppercase mb-2">CLOUD SYNC</h2>
                            <p className="text-gray-400 text-sm mb-8">
                                Simpan data ke cloud, akses dari device lain, dan backup otomatis. Login dengan Google untuk memulai.
                            </p>
                            <button 
                                onClick={handleLogin}
                                className="w-full bg-white text-black py-4 rounded-xl font-black uppercase flex items-center justify-center gap-3 hover:bg-gray-200 transition-all shadow-xl"
                            >
                                <User size={20}/> LOGIN DENGAN GOOGLE
                            </button>
                        </>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto pb-20 animate-in fade-in">
            {/* Header */}
            <div className="flex justify-between items-end mb-8">
                <div className="flex items-center gap-4">
                    <img src={user.photoURL || ''} className="w-16 h-16 rounded-full border-2 border-white/20" alt="User"/>
                    <div>
                        <h2 className="text-3xl font-black text-white italic uppercase">{user.displayName}</h2>
                        <p className="text-blue-400 font-bold text-xs uppercase tracking-widest flex items-center gap-1"><Cloud size={12}/> CLOUD ACTIVE</p>
                    </div>
                </div>
                <button onClick={onLogout} className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white px-4 py-2 rounded-lg text-xs font-black uppercase transition-all flex items-center gap-2">
                    <LogOut size={14}/> LOGOUT
                </button>
            </div>

            {/* Create Slot */}
            <div className="bg-[#161826] p-6 rounded-3xl border border-white/5 mb-8 flex gap-4 items-end">
                <div className="flex-1">
                    <label className="text-[10px] font-black text-gray-500 uppercase italic mb-2 block">BUAT SLOT BARU</label>
                    <input 
                        className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white font-bold outline-none focus:border-blue-500/50"
                        placeholder="Nama Slot (misal: Cabang Jakarta)"
                        value={newSlotName}
                        onChange={(e) => setNewSlotName(e.target.value)}
                    />
                </div>
                <button 
                    onClick={handleCreateSlot}
                    disabled={!newSlotName.trim() || loading}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-xl font-black uppercase text-xs flex items-center gap-2 shadow-lg disabled:opacity-50"
                >
                    <Plus size={16}/> BUAT & SYNC
                </button>
            </div>

            {/* Slots List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Auto Backup Slot (Implicit if exists) */}
                {slots.filter(s => s.isAuto).map(slot => (
                    <div key={slot.id} className="bg-gradient-to-br from-purple-500/10 to-[#161826] border border-purple-500/30 p-6 rounded-3xl relative overflow-hidden group">
                        <div className="flex justify-between items-start mb-4">
                            <div className="bg-purple-500/20 text-purple-400 p-2 rounded-lg"><History size={20}/></div>
                            <span className="text-[9px] font-black bg-purple-500 text-white px-2 py-1 rounded">AUTO BACKUP</span>
                        </div>
                        <h3 className="text-xl font-black text-white italic uppercase mb-1">AUTO SAVE</h3>
                        <p className="text-[10px] text-gray-400 mb-6 font-mono">Last: {new Date(slot.lastSynced).toLocaleString()}</p>
                        
                        <div className="flex gap-2">
                            <button onClick={() => handleRestoreFromSlot(slot)} className="flex-1 bg-white/5 hover:bg-white/10 text-white py-2 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2">
                                <Download size={14}/> RESTORE
                            </button>
                        </div>
                    </div>
                ))}

                {/* Manual Slots */}
                {slots.filter(s => !s.isAuto).map(slot => (
                    <div key={slot.id} className="bg-[#161826] border border-white/5 hover:border-blue-500/30 p-6 rounded-3xl relative overflow-hidden group transition-all">
                        <div className="flex justify-between items-start mb-4">
                            <div className="bg-blue-500/10 text-blue-500 p-2 rounded-lg"><Cloud size={20}/></div>
                            <button onClick={() => handleDeleteSlot(slot.id)} className="text-gray-600 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                        </div>
                        <h3 className="text-xl font-black text-white italic uppercase mb-1 truncate" title={slot.name}>{slot.name}</h3>
                        <p className="text-[10px] text-gray-400 mb-6 font-mono">Last: {new Date(slot.lastSynced).toLocaleString()}</p>
                        
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => handleSyncToSlot(slot)} className="bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 shadow-lg">
                                <RefreshCw size={14}/> SYNC UP
                            </button>
                            <button onClick={() => handleRestoreFromSlot(slot)} className="bg-white/5 hover:bg-white/10 text-white py-2 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-2 border border-white/5">
                                <Download size={14}/> LOAD
                            </button>
                        </div>
                    </div>
                ))}

                {slots.length === 0 && (
                    <div className="col-span-full text-center py-20 text-gray-500 text-xs font-bold uppercase tracking-widest opacity-50">
                        BELUM ADA SLOT TERSIMPAN
                    </div>
                )}
            </div>
        </div>
    );
};

export default CloudSyncPage;
