import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc,
  orderBy,
  serverTimestamp,
  getDocs,
  getDoc,
  setDoc,
  increment,
  runTransaction
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { getDocFromServer, doc as firestoreDoc } from 'firebase/firestore';
import { Novel, Chapter, Character, UserProfile } from './types';

// --- Error Handling ---

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
import { 
  Book, 
  Plus, 
  User as UserIcon, 
  Settings, 
  LogOut, 
  ChevronRight, 
  PenTool, 
  Users, 
  Sparkles, 
  Heart,
  Share2,
  Eye,
  Trash2, 
  ArrowLeft,
  Save,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { generatePlot, generateChapterContent, generateCover } from './services/gemini';

// --- Components ---

const Loading = () => (
  <div className="flex h-screen items-center justify-center bg-white">
    <div className="h-8 w-8 animate-spin border-4 border-black border-t-transparent"></div>
  </div>
);

const Auth = () => {
  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white p-4 text-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md"
      >
        <div className="mb-8 flex justify-center">
          <Book size={64} strokeWidth={1.5} />
        </div>
        <h1 className="mb-4 text-5xl font-serif font-bold tracking-tighter">روايتي</h1>
        <p className="mb-8 text-black/60">اكتب قصتك القادمة في بيئة هادئة وراقية.</p>
        <button onClick={handleLogin} className="monochrome-button w-full">
          <Sparkles size={20} />
          <span>ابدأ الكتابة الآن</span>
        </button>
      </motion.div>
    </div>
  );
};

const ConfirmModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  onConfirm: () => void, 
  title: string, 
  message: string 
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-sm bg-white p-8">
        <h3 className="mb-2 text-xl font-bold">{title}</h3>
        <p className="mb-8 text-sm text-black/60">{message}</p>
        <div className="flex gap-4">
          <button 
            onClick={() => {
              onConfirm();
              onClose();
            }} 
            className="monochrome-button flex-grow bg-red-600 hover:bg-red-700"
          >
            حذف
          </button>
          <button onClick={onClose} className="monochrome-button-outline flex-grow">إلغاء</button>
        </div>
      </motion.div>
    </div>
  );
};

const PublishModal = ({ 
  isOpen, 
  onClose, 
  onPublish, 
  initialName,
  initialCover
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  onPublish: (name: string, cover: string) => void,
  initialName?: string,
  initialCover?: string
}) => {
  const [name, setName] = useState(initialName || '');
  const [cover, setCover] = useState(initialCover || '');
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      setCover(reader.result as string);
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-md bg-white p-8">
        <h3 className="mb-6 text-2xl font-bold">إعدادات النشر</h3>
        <div className="space-y-6">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">اسم الكاتب</label>
            <input 
              value={name} 
              onChange={e => setName(e.target.value)} 
              className="monochrome-input" 
              placeholder="اسمك الأدبي" 
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">غلاف الرواية</label>
            <div className="flex items-center gap-4">
              <div className="h-32 w-24 shrink-0 border border-black/10 bg-black/5 flex items-center justify-center overflow-hidden">
                {cover ? (
                  <img src={cover} alt="Cover" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <Book size={24} className="opacity-20" />
                )}
              </div>
              <div className="flex-grow">
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileChange}
                  className="hidden" 
                  id="cover-upload"
                />
                <label htmlFor="cover-upload" className="monochrome-button-outline cursor-pointer py-2 text-xs">
                  {uploading ? 'جاري الرفع...' : 'رفع صورة'}
                </label>
              </div>
            </div>
          </div>
          <div className="flex gap-4 pt-4">
            <button 
              onClick={() => onPublish(name, cover)} 
              disabled={!name || uploading}
              className="monochrome-button flex-grow"
            >
              تأكيد النشر
            </button>
            <button onClick={onClose} className="monochrome-button-outline flex-grow">إلغاء</button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'explore' | 'novel' | 'editor' | 'characters' | 'settings' | 'reader'>('dashboard');
  const [selectedNovel, setSelectedNovel] = useState<Novel | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [novels, setNovels] = useState<Novel[]>([]);
  const [publicNovels, setPublicNovels] = useState<Novel[]>([]);
  const [showNewNovelModal, setShowNewNovelModal] = useState(false);
  const [newNovelTitle, setNewNovelTitle] = useState('');
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(firestoreDoc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'novels'), where('authorUid', '==', user.uid), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Novel));
      setNovels(docs);
      
      // Keep selectedNovel in sync
      if (selectedNovel) {
        const updated = docs.find(n => n.id === selectedNovel.id);
        if (updated) setSelectedNovel(updated);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'novels');
    });
    return () => unsubscribe();
  }, [user, selectedNovel?.id]);

  useEffect(() => {
    const q = query(collection(db, 'novels'), where('status', '==', 'published'), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Novel));
      setPublicNovels(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'public_novels');
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <Loading />;
  if (!user) return <Auth />;

  const createNovel = async () => {
    if (!newNovelTitle.trim()) return;
    const path = 'novels';
    try {
      await addDoc(collection(db, path), {
        authorUid: user.uid,
        title: newNovelTitle.trim(),
        genre: 'دراما',
        summary: '',
        status: 'draft',
        likesCount: 0,
        viewsCount: 0,
        sharesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewNovelTitle('');
      setShowNewNovelModal(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteNovel = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'حذف الرواية',
      message: 'هل أنت متأكد من حذف هذه الرواية؟ سيتم حذف جميع الفصول والشخصيات المرتبطة بها نهائياً.',
      onConfirm: async () => {
        const path = `novels/${id}`;
        try {
          await deleteDoc(doc(db, 'novels', id));
          if (selectedNovel?.id === id) {
            setView('dashboard');
            setSelectedNovel(null);
          }
        } catch (e) {
          handleFirestoreError(e, OperationType.DELETE, path);
        }
      }
    });
  };

  const incrementStat = async (novelId: string, stat: 'likesCount' | 'viewsCount' | 'sharesCount') => {
    if (!user) return;
    const path = `novels/${novelId}`;
    
    try {
      const novelRef = doc(db, 'novels', novelId);
      
      if (stat === 'likesCount') {
        const likeRef = doc(db, `novels/${novelId}/likes`, user.uid);
        
        await runTransaction(db, async (transaction) => {
          const likeDoc = await transaction.get(likeRef);
          const novelDoc = await transaction.get(novelRef);
          
          if (!novelDoc.exists()) return;
          
          if (likeDoc.exists()) {
            // Unlike
            transaction.delete(likeRef);
            transaction.update(novelRef, {
              likesCount: increment(-1)
            });
          } else {
            // Like
            transaction.set(likeRef, {
              uid: user.uid,
              createdAt: serverTimestamp()
            });
            transaction.update(novelRef, {
              likesCount: increment(1)
            });
          }
        });
      } else {
        await updateDoc(novelRef, {
          [stat]: increment(1)
        });
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black pb-20 md:pb-0">
      {/* Navigation - Top (Desktop) */}
      <nav className="sticky top-0 z-50 border-b border-black/10 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => {
                setView('dashboard');
                setSelectedNovel(null);
              }}
              className="font-serif text-2xl font-bold tracking-tighter"
            >
              روايتي
            </button>
            {selectedNovel && (
              <div className="flex items-center gap-2 text-black/40">
                <ChevronRight size={16} />
                <span className="max-w-[150px] truncate font-medium text-black">{selectedNovel.title}</span>
              </div>
            )}
          </div>
          <div className="hidden items-center gap-6 md:flex">
            <button onClick={() => setView('dashboard')} className={`transition-all ${view === 'dashboard' ? 'font-bold' : 'opacity-50 hover:opacity-100'}`}>المكتبة</button>
            <button onClick={() => setView('explore')} className={`transition-all ${view === 'explore' ? 'font-bold' : 'opacity-50 hover:opacity-100'}`}>استكشاف</button>
            <button onClick={() => setView('settings')} className={`transition-all ${view === 'settings' ? 'font-bold' : 'opacity-50 hover:opacity-100'}`}><Settings size={20} /></button>
            <button onClick={() => signOut(auth)} className="opacity-50 hover:opacity-100 hover:text-red-600"><LogOut size={20} /></button>
          </div>
          <div className="flex items-center md:hidden">
            <button onClick={() => signOut(auth)} className="opacity-50 hover:opacity-100 hover:text-red-600"><LogOut size={20} /></button>
          </div>
        </div>
      </nav>

      {/* Navigation - Bottom (Mobile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-black/10 bg-white/90 px-6 py-3 backdrop-blur-lg md:hidden">
        <div className="flex items-center justify-around">
          <button 
            onClick={() => setView('dashboard')} 
            className={`flex flex-col items-center gap-1 transition-all ${view === 'dashboard' ? 'text-black' : 'text-black/40'}`}
          >
            <Book size={20} />
            <span className="text-[10px] font-bold uppercase tracking-widest">المكتبة</span>
          </button>
          <button 
            onClick={() => setView('explore')} 
            className={`flex flex-col items-center gap-1 transition-all ${view === 'explore' ? 'text-black' : 'text-black/40'}`}
          >
            <Eye size={20} />
            <span className="text-[10px] font-bold uppercase tracking-widest">الروايات</span>
          </button>
          <button 
            onClick={() => setView('settings')} 
            className={`flex flex-col items-center gap-1 transition-all ${view === 'settings' ? 'text-black' : 'text-black/40'}`}
          >
            <Settings size={20} />
            <span className="text-[10px] font-bold uppercase tracking-widest">الإعدادات</span>
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="mb-12 flex items-end justify-between">
                <div>
                  <h2 className="text-4xl font-serif font-bold">مكتبتي</h2>
                  <p className="text-black/50">كل القصص العظيمة تبدأ بفكرة.</p>
                </div>
                <button 
                  onClick={() => setShowNewNovelModal(true)} 
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white shadow-lg transition-transform hover:scale-110 active:scale-95"
                  title="رواية جديدة"
                >
                  <Plus size={24} />
                </button>
              </div>

              {showNewNovelModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                  <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-md bg-white p-8">
                    <h3 className="mb-6 text-2xl font-bold">رواية جديدة</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">عنوان الرواية</label>
                        <input 
                          value={newNovelTitle} 
                          onChange={e => setNewNovelTitle(e.target.value)} 
                          className="monochrome-input" 
                          placeholder="مثال: أرض زيكولا" 
                          autoFocus
                        />
                      </div>
                      <div className="flex gap-4 pt-4">
                        <button onClick={createNovel} className="monochrome-button flex-grow">بدء الكتابة</button>
                        <button onClick={() => setShowNewNovelModal(false)} className="monochrome-button-outline flex-grow">إلغاء</button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {novels.map(novel => (
                  <div key={novel.id} className="monochrome-card group relative flex flex-col justify-between">
                    <div>
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs uppercase tracking-widest text-black/40">{novel.genre}</span>
                          {novel.status === 'published' && <span className="text-[10px] font-bold text-emerald-600">منشور</span>}
                        </div>
                        <button onClick={() => deleteNovel(novel.id)} className="opacity-0 transition-all group-hover:opacity-100 hover:text-red-600">
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <h3 className="mb-2 text-xl font-bold">{novel.title}</h3>
                      <p className="line-clamp-3 text-sm text-black/60">{novel.summary || 'لا يوجد ملخص بعد...'}</p>
                      
                      <div className="mt-4 flex items-center gap-4 text-[10px] font-bold text-black/30">
                        <div className="flex items-center gap-1"><Eye size={12} /> {novel.viewsCount || 0}</div>
                        <div className="flex items-center gap-1"><Heart size={12} /> {novel.likesCount || 0}</div>
                        <div className="flex items-center gap-1"><Share2 size={12} /> {novel.sharesCount || 0}</div>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setSelectedNovel(novel);
                        setView('novel');
                      }}
                      className="mt-6 flex items-center gap-2 text-sm font-bold underline underline-offset-4"
                    >
                      فتح الرواية <ChevronRight size={14} />
                    </button>
                  </div>
                ))}
                {novels.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center py-20 text-black/30">
                    <Book size={48} strokeWidth={1} className="mb-4" />
                    <p>لا توجد روايات بعد. ابدأ بكتابة أولى روائعك!</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'explore' && (
            <motion.div 
              key="explore"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="mb-12">
                <h2 className="text-4xl font-serif font-bold">استكشاف</h2>
                <p className="text-black/50">اكتشف روائع الكتاب الآخرين.</p>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {publicNovels.map(novel => (
                  <div key={novel.id} className="monochrome-card flex flex-col justify-between overflow-hidden p-0">
                    <div className="h-48 w-full bg-black/5 flex items-center justify-center border-b border-black/5">
                      {novel.coverImage ? (
                        <img src={novel.coverImage} alt={novel.title} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <Book size={32} className="text-black/10" />
                      )}
                    </div>
                    <div className="p-6">
                      <div className="mb-4 flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-widest text-black/40">{novel.genre}</span>
                        <span className="text-[10px] font-bold opacity-30">{novel.authorName}</span>
                      </div>
                      <h3 className="mb-2 text-xl font-bold">{novel.title}</h3>
                      <p className="line-clamp-2 text-sm text-black/60">{novel.summary || 'لا يوجد ملخص...'}</p>
                      
                      <div className="mt-4 flex items-center gap-4 text-[10px] font-bold text-black/30">
                        <div className="flex items-center gap-1"><Eye size={12} /> {novel.viewsCount || 0}</div>
                        <div className="flex items-center gap-1"><Heart size={12} /> {novel.likesCount || 0}</div>
                        <div className="flex items-center gap-1"><Share2 size={12} /> {novel.sharesCount || 0}</div>
                      </div>

                      <button 
                        onClick={() => {
                          setSelectedNovel(novel);
                          setView('reader');
                        }}
                        className="mt-6 flex items-center gap-2 text-sm font-bold underline underline-offset-4"
                      >
                        قراءة الرواية <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {publicNovels.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center py-20 text-black/30">
                    <Eye size={48} strokeWidth={1} className="mb-4" />
                    <p>لا توجد روايات منشورة حالياً.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'novel' && selectedNovel && (
            <NovelDetail 
              novel={selectedNovel} 
              onEditChapter={(ch) => {
                setSelectedChapter(ch);
                setView('editor');
              }}
              onManageCharacters={() => setView('characters')}
              onDeleteNovel={() => deleteNovel(selectedNovel.id)}
            />
          )}

          {view === 'reader' && selectedNovel && (
            <Reader 
              novel={selectedNovel} 
              onBack={() => setView('explore')} 
              onStatUpdate={(stat) => incrementStat(selectedNovel.id, stat)}
            />
          )}

          {view === 'editor' && selectedNovel && selectedChapter && (
            <Editor 
              novel={selectedNovel} 
              chapter={selectedChapter} 
              onBack={() => setView('novel')} 
            />
          )}

          {view === 'characters' && selectedNovel && (
            <CharacterManager 
              novel={selectedNovel} 
              onBack={() => setView('novel')} 
            />
          )}

          {view === 'settings' && (
            <motion.div 
              key="settings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-2xl"
            >
              <h2 className="mb-8 text-4xl font-serif font-bold">الإعدادات</h2>
              <div className="monochrome-card mb-6">
                <h3 className="mb-4 font-bold">الملف الشخصي</h3>
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black text-white">
                    <UserIcon size={32} />
                  </div>
                  <div>
                    <p className="font-bold">{user.displayName}</p>
                    <p className="text-sm text-black/50">{user.email}</p>
                  </div>
                </div>
              </div>
              <div className="monochrome-card">
                <h3 className="mb-4 font-bold">حول التطبيق</h3>
                <p className="text-sm text-black/60">روايتي v1.0.0 - منصة كتابة مدعومة بالذكاء الاصطناعي.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
      />
    </div>
  );
}

// --- Sub-Components ---

const NovelDetail = ({ novel, onEditChapter, onManageCharacters, onDeleteNovel }: { 
  novel: Novel, 
  onEditChapter: (ch: Chapter) => void, 
  onManageCharacters: () => void,
  onDeleteNovel: () => void
}) => {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeTab, setActiveTab] = useState<'chapters' | 'ai'>('chapters');
  const [aiPlot, setAiPlot] = useState('');
  const [generating, setGenerating] = useState(false);
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [generatingCover, setGeneratingCover] = useState(false);

  const handleGenerateCover = async () => {
    setGeneratingCover(true);
    try {
      const coverUrl = await generateCover(novel.title, novel.summary);
      if (coverUrl) {
        await updateDoc(doc(db, 'novels', novel.id), {
          coverImage: coverUrl,
          updatedAt: serverTimestamp()
        });
      }
    } catch (e) {
      console.error(e);
      alert('حدث خطأ أثناء توليد الغلاف.');
    }
    setGeneratingCover(false);
  };
  const [confirmDeleteChapter, setConfirmDeleteChapter] = useState<{ isOpen: boolean, chapterId: string | null }>({
    isOpen: false,
    chapterId: null
  });

  useEffect(() => {
    const q = query(collection(db, `novels/${novel.id}/chapters`), orderBy('order', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChapters(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Chapter)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `novels/${novel.id}/chapters`);
    });
    return () => unsubscribe();
  }, [novel.id]);

  const addChapter = async () => {
    if (!newChapterTitle.trim()) return;
    const path = `novels/${novel.id}/chapters`;
    try {
      await addDoc(collection(db, path), {
        novelId: novel.id,
        title: newChapterTitle.trim(),
        content: '',
        order: chapters.length + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewChapterTitle('');
      setShowAddChapter(false);
    } catch (e) { 
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteChapter = async (chapterId: string) => {
    const path = `novels/${novel.id}/chapters/${chapterId}`;
    try {
      await deleteDoc(doc(db, `novels/${novel.id}/chapters`, chapterId));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const handleGeneratePlot = async () => {
    setGenerating(true);
    try {
      const plot = await generatePlot(novel.title, novel.genre, novel.summary);
      setAiPlot(plot || '');
    } catch (e) { console.error(e); }
    setGenerating(false);
  };

  const togglePublish = async (authorName?: string, coverImage?: string) => {
    const isPublishing = novel.status !== 'published';
    const newStatus = isPublishing ? 'published' : 'draft';
    const path = `novels/${novel.id}`;
    
    const updateData: any = {
      status: newStatus,
      updatedAt: serverTimestamp()
    };

    if (isPublishing && authorName) {
      updateData.authorName = authorName;
      if (coverImage) updateData.coverImage = coverImage;
    }

    try {
      await updateDoc(doc(db, 'novels', novel.id), updateData);
      setShowPublishModal(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="mb-12 flex flex-col gap-8 md:flex-row md:items-start">
        <div className="relative group">
          <div className="h-64 w-48 flex-shrink-0 bg-black/5 flex items-center justify-center border border-black/10 overflow-hidden shadow-sm">
            {novel.coverImage ? (
              <img src={novel.coverImage} alt={novel.title} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Book size={48} className="text-black/20" />
            )}
          </div>
          <button 
            onClick={handleGenerateCover}
            disabled={generatingCover}
            title="توليد غلاف بالذكاء الاصطناعي"
            className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-black text-white shadow-lg transition-all hover:scale-110 disabled:opacity-50 disabled:hover:scale-100"
          >
            {generatingCover ? (
              <div className="h-4 w-4 animate-spin border-2 border-white border-t-transparent"></div>
            ) : (
              <Sparkles size={16} />
            )}
          </button>
        </div>
        <div className="flex-grow">
          <div className="mb-4 flex items-center gap-2">
            <span className="bg-black px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-white">{novel.genre}</span>
            <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${novel.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
              {novel.status === 'published' ? 'منشور' : 'مسودة'}
            </span>
          </div>
          <h2 className="mb-2 text-5xl font-serif font-bold tracking-tighter">{novel.title}</h2>
          {novel.authorName && <p className="mb-4 text-sm opacity-50">بقلم: {novel.authorName}</p>}
          
          <div className="mb-6 flex items-center gap-6 text-xs font-bold opacity-40">
            <div className="flex items-center gap-2"><Eye size={16} /> {novel.viewsCount || 0} مشاهدة</div>
            <div className="flex items-center gap-2"><Heart size={16} /> {novel.likesCount || 0} إعجاب</div>
            <div className="flex items-center gap-2"><Share2 size={16} /> {novel.sharesCount || 0} مشاركة</div>
          </div>

          <div className="flex flex-wrap gap-4">
            <button onClick={onManageCharacters} className="monochrome-button-outline py-2 text-sm">
              <Users size={16} /> الشخصيات
            </button>
            <button 
              onClick={() => novel.status === 'published' ? togglePublish() : setShowPublishModal(true)} 
              className={`monochrome-button py-2 text-sm ${novel.status === 'published' ? 'bg-white text-black border border-black hover:bg-black hover:text-white' : ''}`}
            >
              {novel.status === 'published' ? 'إلغاء النشر' : 'نشر الرواية'}
            </button>
            <button onClick={onDeleteNovel} className="monochrome-button-outline py-2 text-sm text-red-600 border-red-200 hover:bg-red-50">
              <Trash2 size={16} /> حذف الرواية
            </button>
          </div>
        </div>
      </div>

      <div className="mb-8 flex border-b border-black/10">
        <button 
          onClick={() => setActiveTab('chapters')}
          className={`px-6 py-3 text-sm font-bold transition-all ${activeTab === 'chapters' ? 'border-b-2 border-black' : 'opacity-40'}`}
        >
          الفصول
        </button>
        <button 
          onClick={() => setActiveTab('ai')}
          className={`flex items-center gap-2 px-6 py-3 text-sm font-bold transition-all ${activeTab === 'ai' ? 'border-b-2 border-black' : 'opacity-40'}`}
        >
          <Sparkles size={14} /> مولد الحبكة AI
        </button>
      </div>

      {activeTab === 'chapters' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">{chapters.length} فصل</h3>
            <button onClick={() => setShowAddChapter(true)} className="monochrome-button py-2 text-sm">
              <Plus size={16} /> فصل جديد
            </button>
          </div>

          {showAddChapter && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-md bg-white p-8">
                <h3 className="mb-6 text-2xl font-bold">فصل جديد</h3>
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">عنوان الفصل</label>
                    <input 
                      value={newChapterTitle} 
                      onChange={e => setNewChapterTitle(e.target.value)} 
                      className="monochrome-input" 
                      placeholder="مثال: البداية" 
                      autoFocus
                    />
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button onClick={addChapter} className="monochrome-button flex-grow">إضافة</button>
                    <button onClick={() => setShowAddChapter(false)} className="monochrome-button-outline flex-grow">إلغاء</button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          <div className="grid gap-4">
            {chapters.map(ch => (
              <div key={ch.id} className="monochrome-card flex items-center justify-between py-4">
                <div className="flex items-center gap-4">
                  <span className="font-serif text-2xl text-black/20">{ch.order}</span>
                  <span className="font-bold">{ch.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => onEditChapter(ch)} className="monochrome-button-outline px-4 py-2 text-xs">تحرير</button>
                  <button 
                    onClick={() => setConfirmDeleteChapter({ isOpen: true, chapterId: ch.id })} 
                    className="p-2 text-black/20 hover:text-red-600 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {chapters.length === 0 && (
              <div className="py-12 text-center text-black/30">لا توجد فصول بعد.</div>
            )}
          </div>
        </div>
      ) : (
        <div className="monochrome-card">
          {!aiPlot ? (
            <div className="py-12 text-center">
              <Sparkles size={48} className="mx-auto mb-4 text-black/10" />
              <h4 className="mb-2 font-bold">هل تحتاج إلى إلهام؟</h4>
              <p className="mb-6 text-sm text-black/50">سيقوم الذكاء الاصطناعي باقتراح حبكة كاملة بناءً على عنوان روايتك.</p>
              <button 
                onClick={handleGeneratePlot} 
                disabled={generating}
                className="monochrome-button mx-auto"
              >
                {generating ? 'جاري التوليد...' : 'توليد مقترح كامل'}
              </button>
            </div>
          ) : (
            <div className="prose prose-sm max-w-none">
              <div className="mb-4 flex items-center justify-between border-b border-black/10 pb-4">
                <h4 className="font-bold">مقترح الحبكة الذكي</h4>
                <button onClick={() => setAiPlot('')} className="text-xs underline">إعادة التوليد</button>
              </div>
              <Markdown>{aiPlot}</Markdown>
            </div>
          )}
        </div>
      )}

      <ConfirmModal 
        isOpen={confirmDeleteChapter.isOpen}
        onClose={() => setConfirmDeleteChapter({ isOpen: false, chapterId: null })}
        onConfirm={() => {
          if (confirmDeleteChapter.chapterId) {
            deleteChapter(confirmDeleteChapter.chapterId);
          }
        }}
        title="حذف الفصل"
        message="هل أنت متأكد من حذف هذا الفصل؟ لا يمكن التراجع عن هذه العملية."
      />

      <PublishModal 
        isOpen={showPublishModal}
        onClose={() => setShowPublishModal(false)}
        onPublish={(name, cover) => togglePublish(name, cover)}
        initialName={novel.authorName}
        initialCover={novel.coverImage}
      />
    </motion.div>
  );
};

const Reader = ({ novel, onBack, onStatUpdate }: { novel: Novel, onBack: () => void, onStatUpdate: (stat: 'likesCount' | 'viewsCount' | 'sharesCount') => void }) => {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);
  const [hasViewed, setHasViewed] = useState(false);
  const [hasLiked, setHasLiked] = useState(false);

  useEffect(() => {
    if (!hasViewed) {
      onStatUpdate('viewsCount');
      setHasViewed(true);
    }
  }, [novel.id]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const likeRef = doc(db, `novels/${novel.id}/likes`, auth.currentUser.uid);
    const unsubscribe = onSnapshot(likeRef, (doc) => {
      setHasLiked(doc.exists());
    });
    return () => unsubscribe();
  }, [novel.id]);

  useEffect(() => {
    const q = query(collection(db, `novels/${novel.id}/chapters`), orderBy('order', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Chapter));
      setChapters(docs);
      if (docs.length > 0 && !activeChapter) setActiveChapter(docs[0]);
    });
    return () => unsubscribe();
  }, [novel.id]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm opacity-50 hover:opacity-100">
          <ArrowLeft size={16} /> العودة للاستكشاف
        </button>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onStatUpdate('likesCount')}
            className={`flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-bold transition-all ${hasLiked ? 'bg-red-50 text-red-600 border-red-200' : 'hover:bg-red-50 hover:text-red-600'}`}
          >
            <Heart size={14} fill={hasLiked ? "currentColor" : "none"} /> {novel.likesCount || 0}
          </button>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              onStatUpdate('sharesCount');
              alert('تم نسخ الرابط!');
            }}
            className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-bold transition-all hover:bg-blue-50 hover:text-blue-600"
          >
            <Share2 size={14} /> مشاركة
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-12 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <h3 className="mb-4 text-xs font-bold uppercase tracking-widest opacity-40">الفصول</h3>
          <div className="flex flex-col gap-2">
            {chapters.map(ch => (
              <button 
                key={ch.id}
                onClick={() => setActiveChapter(ch)}
                className={`text-right px-4 py-2 text-sm transition-all ${activeChapter?.id === ch.id ? 'bg-black text-white' : 'hover:bg-black/5'}`}
              >
                {ch.order}. {ch.title}
              </button>
            ))}
          </div>
        </aside>

        <article className="flex-grow">
          <div className="mb-8 border-b border-black/10 pb-8 text-center">
            <div className="mx-auto mb-6 h-64 w-48 border border-black/10 bg-black/5 flex items-center justify-center overflow-hidden shadow-xl">
              {novel.coverImage ? (
                <img src={novel.coverImage} alt={novel.title} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <Book size={48} className="text-black/20" />
              )}
            </div>
            <h1 className="mb-2 text-4xl font-serif font-bold tracking-tighter">{novel.title}</h1>
            <p className="text-sm opacity-50">بواسطة: {novel.authorName || 'كاتب مجهول'}</p>
          </div>

          {activeChapter ? (
            <div className="prose prose-lg max-w-none">
              <h2 className="mb-8 text-2xl font-serif font-bold">{activeChapter.title}</h2>
              <div className="whitespace-pre-wrap font-serif text-lg leading-relaxed text-black/80">
                {activeChapter.content || 'لا يوجد محتوى في هذا الفصل بعد.'}
              </div>
            </div>
          ) : (
            <div className="py-20 text-center text-black/30">اختر فصلاً للبدء بالقراءة.</div>
          )}
        </article>
      </div>
    </motion.div>
  );
};

const Editor = ({ novel, chapter, onBack }: { novel: Novel, chapter: Chapter, onBack: () => void }) => {
  const [content, setContent] = useState(chapter.content);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const contentRef = useRef(content);

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  const save = useCallback(async (contentToSave: string) => {
    if (saving) return;
    setSaving(true);
    const path = `novels/${novel.id}/chapters/${chapter.id}`;
    try {
      await updateDoc(doc(db, `novels/${novel.id}/chapters`, chapter.id), {
        content: contentToSave,
        updatedAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'novels', novel.id), {
        updatedAt: serverTimestamp()
      });
      setLastSaved(new Date());
    } catch (e) { 
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
    setSaving(false);
  }, [novel.id, chapter.id, saving]);

  // Auto-save every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (contentRef.current !== chapter.content) {
        save(contentRef.current);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [save, chapter.content]);

  const handleAiGenerate = async () => {
    setGenerating(true);
    try {
      const aiContent = await generateChapterContent(
        novel.title, 
        chapter.title, 
        novel.summary, 
        "هذا هو الفصل رقم " + chapter.order
      );
      if (aiContent) {
        setContent(prev => prev + (prev ? '\n\n' : '') + aiContent);
      }
    } catch (e) {
      console.error(e);
      alert('حدث خطأ أثناء توليد المحتوى.');
    }
    setGenerating(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm opacity-50 hover:opacity-100">
          <ArrowLeft size={16} /> العودة للرواية
        </button>
        <div className="flex items-center gap-4">
          {lastSaved && (
            <span className="text-[10px] opacity-30">
              آخر حفظ: {lastSaved.toLocaleTimeString('ar-EG')}
            </span>
          )}
          <button 
            onClick={handleAiGenerate} 
            disabled={generating}
            className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs font-bold transition-all hover:bg-purple-50 hover:text-purple-600 disabled:opacity-50"
          >
            <Sparkles size={14} /> {generating ? 'جاري الكتابة...' : 'كتابة بالذكاء الاصطناعي'}
          </button>
          <span className="text-xs text-black/40">{saving ? 'جاري الحفظ...' : 'تم الحفظ'}</span>
          <button onClick={() => save(content)} className="monochrome-button py-2 text-sm">
            <Save size={16} /> حفظ
          </button>
        </div>
      </div>
      <div className="monochrome-card min-h-[600px] p-0">
        <div className="border-b border-black/10 p-6">
          <h2 className="text-3xl font-serif font-bold tracking-tighter">{chapter.title}</h2>
        </div>
        <textarea 
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="ابدأ الكتابة هنا..."
          className="h-full min-h-[500px] w-full resize-none p-8 font-serif text-lg leading-relaxed outline-none"
        />
      </div>
    </motion.div>
  );
};

const CharacterManager = ({ novel, onBack }: { novel: Novel, onBack: () => void }) => {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'protagonist' | 'antagonist' | 'supporting'>('protagonist');

  useEffect(() => {
    const q = query(collection(db, `novels/${novel.id}/characters`), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setCharacters(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Character)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `novels/${novel.id}/characters`);
    });
    return () => unsubscribe();
  }, [novel.id]);

  const addChar = async () => {
    if (!newName) return;
    const path = `novels/${novel.id}/characters`;
    try {
      await addDoc(collection(db, path), {
        novelId: novel.id,
        name: newName,
        role: newRole,
        traits: '',
        description: '',
        createdAt: serverTimestamp(),
      });
      setNewName('');
      setShowAdd(false);
    } catch (e) { 
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="mb-12 flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm opacity-50 hover:opacity-100">
          <ArrowLeft size={16} /> العودة للرواية
        </button>
        <button onClick={() => setShowAdd(true)} className="monochrome-button py-2 text-sm">
          <Plus size={16} /> إضافة شخصية
        </button>
      </div>

      <h2 className="mb-8 text-4xl font-serif font-bold">الشخصيات</h2>

      <div className="grid gap-6 sm:grid-cols-2">
        {characters.map(char => (
          <div key={char.id} className="monochrome-card">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-40">{char.role}</span>
              <button onClick={() => deleteDoc(doc(db, `novels/${novel.id}/characters`, char.id))} className="text-black/20 hover:text-red-600"><Trash2 size={14} /></button>
            </div>
            <h3 className="text-xl font-bold">{char.name}</h3>
            <p className="mt-2 text-sm text-black/60">{char.description || 'لا يوجد وصف بعد...'}</p>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-full max-w-md bg-white p-8">
            <h3 className="mb-6 text-2xl font-bold">إضافة شخصية جديدة</h3>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">الاسم</label>
                <input value={newName} onChange={e => setNewName(e.target.value)} className="monochrome-input" placeholder="اسم الشخصية" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-widest opacity-50">الدور</label>
                <select 
                  value={newRole} 
                  onChange={e => setNewRole(e.target.value as any)}
                  className="monochrome-input"
                >
                  <option value="protagonist">بطل</option>
                  <option value="antagonist">خصم</option>
                  <option value="supporting">داعم</option>
                </select>
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={addChar} className="monochrome-button flex-grow">إضافة</button>
                <button onClick={() => setShowAdd(false)} className="monochrome-button-outline flex-grow">إلغاء</button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};
