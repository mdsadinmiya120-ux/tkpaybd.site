export type TransactionType = 'Payin' | 'Payout';
export type TransactionStatus = 'Pending' | 'Success' | 'Failed' | 'Processing';
export type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket';

export interface Transaction {
  id: string;
  transactionId: string;
  merchantId?: string;
  type: TransactionType;
  amount: number;
  currency: string;
  status: TransactionStatus;
  method: PaymentMethod;
  customerPhone?: string;
  customerName?: string;
  createdAt: string;
  charge: number;
  walletNumber?: string;
}

export interface ApiKeyConfig {
  publicKey: string;
  secretKey: string;
  webhookUrl: string;
  mode: 'Live' | 'Sandbox';
  ipWhitelisted: string;
  createdAt: string;
}

export interface DepositWalletNumber {
  id: string;
  merchantId?: string;
  method: 'bKash' | 'Nagad' | 'Rocket';
  number: string;
  label?: 'Personal' | 'Agent';
  limit?: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface MerchantProfile {
  merchantId: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  websiteUrl?: string;
  balance: number;
  totalDeposits: number;
  depositCount: number;
  todayDeposits: number;
  totalWithdrawals: number;
  withdrawalCount: number;
  todayWithdrawals: number;
  kycStatus: 'Verified' | 'Pending' | 'Unverified';
  password?: string;
  isAdminAgent?: boolean;
  isPartnerAgent?: boolean;
  partnershipStatus?: 'None' | 'Pending Verification' | 'Approved' | 'Rejected' | 'Inactive';
  isActive?: boolean;
  isApproved?: boolean;
  status?: string;
  accountStatus?: string;
  commissionPayin?: number;
  commissionPayout?: number;
  isCommissionActive?: boolean;
  commissionStatus?: 'Active' | 'Inactive' | 'Deactive';
  accountType?: 'Partnership Agent' | 'Payment Gateway Use' | 'Merchant';
  feeType?: 'Commission' | 'Charge';
  depositNumbers?: DepositWalletNumber[];
}

export interface VerificationRequest {
  id: string;
  merchantId: string;
  merchantName: string;
  type: 'GATEWAY_1350' | 'GATEWAY_600' | 'PARTNER_AGENT';
  title: string;
  phone: string;
  trxId?: string;
  nidNumber?: string;
  whatsapp?: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedAt: string;
  nidFrontPreview?: string;
  nidBackPreview?: string;
}

export interface DepositLinkItem {
  id: string;
  transactionId: string;
  merchantId: string;
  amount: number;
  method: PaymentMethod;
  link: string;
  isActive: boolean;
  createdBy?: 'merchant' | 'superadmin';
  note?: string;
  createdAt: string;
  status?: TransactionStatus;
}

export interface BalanceTransferRecord {
  id: string;
  transferId: string;
  fromMerchantId: string;
  fromMerchantName: string;
  toMerchantId: string;
  toMerchantName: string;
  amount: number;
  bdtAmount?: number;
  rate?: number;
  note?: string;
  createdAt: string;
  status: 'Success' | 'Failed';
}

export interface AddBalanceRequest {
  id: string;
  requestId: string;
  merchantId: string;
  merchantName: string;
  method: PaymentMethod | 'USDT';
  amount: number;
  bdtAmount?: number;
  rate?: number;
  receiverNumber: string;
  senderPhone: string;
  trxId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}
