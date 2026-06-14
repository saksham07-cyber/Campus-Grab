export interface FreelancePost {
  id: string;
  clientUid: string;
  clientName: string;
  title: string;
  description: string;
  budget: number;
  deadline: string;
  category: string;
  status: 'open' | 'assigned' | 'in-progress' | 'under-review' | 'completed';
  assignedTo?: string; // UID of the freelancer
  assignedToName?: string;
  submittedWorkUrl?: string; // Link to the work (Google Drive, Github, etc)
  paymentStatus?: 'pending' | 'funded' | 'released' | 'refunded';
  isEscrowActive?: boolean;
  createdAt: any;
}

export interface CollegeOption {
  id: string;
  name: string;
  domains: string[];
  placeholder: string;
}

export const COLLEGES: CollegeOption[] = [
  {
    id: 'jssaten',
    name: 'JSS Academy of Technical Education (JSSATEN, Noida)',
    domains: ['jssaten.ac.in', 'jss.in'],
    placeholder: 'student@jssaten.ac.in'
  },
  {
    id: 'jssuni',
    name: 'JSS University (JSS Academy of Higher Education & Research, Noida)',
    domains: ['jssuninoida.edu.in', 'jssuni.edu.in'],
    placeholder: 'student@jssuninoida.edu.in'
  },
  {
    id: 'jiit',
    name: 'Jaypee Institute of Information Technology (JIIT, Noida)',
    domains: ['jiit.ac.in', 'mail.jiit.ac.in'],
    placeholder: 'student@mail.jiit.ac.in'
  },
  {
    id: 'kiet',
    name: 'KIET Group of Institutions (KIET, Ghaziabad)',
    domains: ['kiet.edu'],
    placeholder: 'student@kiet.edu'
  },
  {
    id: 'akgec',
    name: 'Ajay Kumar Garg Engineering College (AKGEC, Ghaziabad)',
    domains: ['akgec.ac.in'],
    placeholder: 'student@akgec.ac.in'
  },
  {
    id: 'abesec',
    name: 'ABES Engineering College (ABESEC, Ghaziabad)',
    domains: ['abes.ac.in', 'abesec.in'],
    placeholder: 'student@abes.ac.in'
  },
  {
    id: 'other',
    name: 'Other University / College',
    domains: ['.edu', '.edu.in', '.ac.in'],
    placeholder: 'yourname@yourcollege.edu'
  }
];

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  studentType?: 'day-scholar' | 'hosteller';
  collegeId?: string;
  college?: string;
  isVerified: boolean;
  rating: number;
  ratingCount: number;
  ecoImpactScore: number;
  totalEarnings: number;
  reviewCount: number;
  averageRating: number;
  isPremium?: boolean;
  blockchainId?: string;
  savedItems?: string[]; // Array of Item IDs
  createdAt: any;
}

export interface Item {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerStudentType: 'day-scholar' | 'hosteller';
  sellerCollege?: string;
  title: string;
  description: string;
  price: number;
  category: string;
  type: 'sale' | 'rent';
  condition: 'New' | 'Excellent' | 'Good' | 'Fair';
  isNegotiable: boolean;
  images: string[];
  status: 'available' | 'sold' | 'rented';
  location: string;
  isBulk: boolean;
  createdAt: any;
  soldAt?: any;
  rentedAt?: any;
  rentalDuration?: string;
  depositAmount?: number;
  availableFrom?: any;
}

export interface Chat {
  id: string;
  participants: string[];
  itemId: string;
  lastMessage: string;
  updatedAt: any;
}

export interface Message {
  id: string;
  senderUid: string;
  text: string;
  createdAt: any;
}

export interface Review {
  id: string;
  targetUid: string;
  reviewerUid: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: any;
}

export interface CampusEvent {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: 'academic' | 'cultural' | 'sports' | 'tech' | 'other';
  image?: string;
  attendees: string[]; // Array of UIDs
  registrationLink?: string;
  externalLink?: string;
  price?: number;
  isFree?: boolean;
  createdAt: any;
}

export interface Society {
  id: string;
  name: string;
  description: string;
  category: string;
  logo?: string;
  coverImage?: string;
  members: string[]; // Array of UIDs
  admins: string[]; // Array of UIDs who can post
  socialLinks?: {
    instagram?: string;
    linkedin?: string;
    website?: string;
  };
  tags: string[];
  createdAt: any;
}
