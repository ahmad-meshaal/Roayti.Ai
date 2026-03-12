export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  bio?: string;
  createdAt: any;
}

export interface Novel {
  id: string;
  authorUid: string;
  authorName?: string;
  title: string;
  genre: string;
  summary: string;
  coverImage?: string;
  status: 'draft' | 'published';
  likesCount: number;
  viewsCount: number;
  sharesCount: number;
  createdAt: any;
  updatedAt: any;
}

export interface Chapter {
  id: string;
  novelId: string;
  title: string;
  content: string;
  order: number;
  createdAt: any;
  updatedAt: any;
}

export interface Character {
  id: string;
  novelId: string;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting';
  traits: string;
  description: string;
  createdAt: any;
}
