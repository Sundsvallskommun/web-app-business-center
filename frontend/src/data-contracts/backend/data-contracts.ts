/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface CaseMessageDto {
  message: string;
  files?: any[];
}

export interface CaseStatusResponse {
  caseId?: string;
  externalCaseId?: string;
  caseType?: string;
  status?: string;
  externalStatus?: string;
  firstSubmitted?: string;
  lastStatusChange?: string;
  system?: string;
  namespace?: string;
  errandNumber?: string;
  propertyDesignations?: string[];
  messagesAllowed: boolean;
}

export interface AttachmentResponse {
  attachmentId: string;
  name: string;
  contentType?: string;
}

export interface FrontendMessageResponse {
  conversationId: string;
  messageId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  message: string;
  sent: string;
  sender: string;
  attachments: AttachmentResponse[];
}

export interface CasesApiResponse {
  data: CaseStatusResponse[];
  message: string;
}

export interface CaseMessagesApiResponse {
  data: FrontendMessageResponse[];
  message: string;
}

export interface FeedbackDto {
  body: string;
}

export interface RepresentsDto {
  organizationNumber?: string;
  personNumber?: string;
  mode?: 'PRIVATE' | 'BUSINESS' | 0 | 1;
}

export interface ContactSettingChannel {
  contactMethod: string;
  destination: string;
  disabled?: boolean;
  alias: string;
}

export interface ContactSetting {
  id: string;
  partyId: string;
  contactChannels: ContactSettingChannel[];
  created: string;
  modified: string;
  virtual: boolean;
  alias: string;
  municipalityId: string;
}

export interface ClientContactSettingNotifications {
  email_enabled: boolean;
  phone_enabled: boolean;
}

export interface ClientContactSettingDecicionsAndDocuments {
  digitalInbox: boolean;
  myPages: boolean;
  snailmail: boolean;
}

export interface ClientContactSettingAddress {
  careOf?: string;
  street?: string;
  apartmentNumber?: string;
  postcode?: string;
  city?: string;
}

export interface ClientContactSetting {
  id?: string;
  createdById?: string;
  name?: string;
  email?: string | null;
  phone?: string | null;
  address?: ClientContactSettingAddress | null;
  notifications?: ClientContactSettingNotifications;
  decicionsAndDocuments?: ClientContactSettingDecicionsAndDocuments;
  virtual?: boolean;
  alias?: string | null;
  municipalityId?: string | null;
  modified?: string;
}

export interface RepresentingPrivateEntity {
  name: string;
  personNumber?: string;
  information?: Information;
}

export interface RepresentingBusinessEntity {
  organizationName: string;
  organizationNumber: string;
  isAuthorizedSignatory?: boolean;
  information: Information;
  whitelisted?: boolean;
}

export interface Information {
  address: ClientContactSettingAddress;
}

export interface RepresentingEntity {
  BUSINESS?: RepresentingBusinessEntity;
  PRIVATE?: RepresentingPrivateEntity;
  mode: 'PRIVATE' | 'BUSINESS' | 0 | 1;
}

export interface ClientRepresentingApiResponse {
  data: RepresentingEntity;
  message: string;
}

export interface ServiceDetails {
  restyp: string[];
  transportMode: string[];
  aids: string[];
  addon: string[];
  comment: string;
  isWinterService: boolean;
}

export interface AssetDetailGroup {
  label?: string;
  values: string[];
}

export interface AssetDetailField {
  label?: string;
  labelKey?: string;
  values: string[];
  groups?: AssetDetailGroup[];
  wide?: boolean;
}

export interface AssetDetailSection {
  id: string;
  heading?: string;
  layout?: 'STACK' | 'COLUMNS';
  fields: AssetDetailField[];
}

export interface AotContact {
  phoneNumber?: string;
  emailAddress?: string;
}

export interface AotResponsiblePerson {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  fromDate?: string;
  addedAt?: string;
}

export interface AotResponsibleStaff {
  role: 'SERVING' | 'SALES';
  persons: AotResponsiblePerson[];
}

export interface AotDetails {
  caseRegistrationNumber?: string;
  sections: AssetDetailSection[];
  contact: AotContact;
  responsibleStaff?: AotResponsibleStaff;
  servingPermitType?: string;
}

export interface AotResponsiblePersonDto {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
}

export interface AotStoredResponsiblePersonDto {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
}

export interface AotContactDto {
  phoneNumber?: string;
  emailAddress?: string;
}

export interface Asset {
  id?: string;
  assetId?: string;
  origin?: string;
  partyId?: string;
  type?: string;
  issued?: string;
  validTo?: string;
  status?: 'ACTIVE' | 'DRAFT' | 'EXPIRED' | 'BLOCKED' | 'TEMPORARY' | 'REPLACED' | 'REVOKED';
  statusReason?: string;
  description?: string;
  replacesId?: string;
  kind: 'PARKING_PERMIT' | 'PARATRANSIT' | 'AOT' | 'OTHER';
  service?: ServiceDetails;
  aot?: AotDetails;
}

export interface AssetsApiResponse {
  data: Asset[];
  message: string;
}

export interface ParkingPermitRenewalPrefill {
  caseMeaning?: string;
  capacity?: string;
  reason?: string;
  walkingAids?: string[];
  walkingAbility?: string;
  walkingDistanceBeforeRest?: string;
  walkingDistanceMax?: string;
  duration?: string;
  canBeAloneWhileParking?: string;
  canBeAloneWhileParkingNote?: string;
  consentContactDoctor?: string;
  consentViewTransportationService?: string;
  signingAbility?: string;
  expirationDate?: string;
}

export interface ParkingPermitRenewalPrefillApiResponse {
  data: ParkingPermitRenewalPrefill;
  message: string;
}

export interface SignMandateDetails {
  granteeId: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  activeFrom: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  inactiveAfter?: string;
}

export interface MandatePaginationDto {
  page?: number;
  limit?: number;
}

export interface CreateMandateDto {
  transactionId: string;
}

export interface Grantor {
  name?: string;
  grantorPartyId: string;
  signatoryPartyId: string;
}

export interface Grantee {
  partyId: string;
}

export interface MandatePart {
  name: string;
  personNumber?: string;
}

export interface MandateDefaults {
  id: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  created?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  updated?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  activeFrom: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  inactiveAfter?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'DELETED';
  whitelisted?: boolean;
}

export interface Mandate {
  grantorDetails?: Grantor;
  granteeDetails?: Grantee;
  id: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  created?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  updated?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  activeFrom: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  inactiveAfter?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'DELETED';
  whitelisted?: boolean;
}

export interface MandatePopulated {
  grantee: MandatePart;
  grantor: MandatePart;
  id: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  created?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  updated?: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  activeFrom: string;
  /** @pattern \d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d.\d+Z? */
  inactiveAfter?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'DELETED';
  whitelisted?: boolean;
}

export interface Meta {
  page?: number;
  limit?: number;
  count?: number;
  totalRecords?: number;
  totalPages?: number;
}

export interface MandatesApiResponse {
  data: Mandate[];
  message: string;
  page?: number;
  limit?: number;
  count?: number;
  totalRecords?: number;
  totalPages?: number;
}

export interface MandateApiResponse {
  data: Mandate;
  message: string;
}

export interface PopulatedMandatesApiResponse {
  data: MandatePopulated[];
  message: string;
  page?: number;
  limit?: number;
  count?: number;
  totalRecords?: number;
  totalPages?: number;
}

export interface SignDto {
  visible: string;
  format: 'PLAIN_TEXT' | 'MARKDOWN' | 'HTML';
  details?: object;
}

export interface SignMandateDto {
  visible: string;
  format: 'PLAIN_TEXT' | 'MARKDOWN' | 'HTML';
  mandate: SignMandateDetails;
}

export interface Sign {
  transactionId: string;
  autoStartToken: string;
  qrCode?: string;
}

export interface SubjectIdentifier {
  value: string;
  type: 'TIN' | 'EMAIL';
}

export interface User {
  subjectIdentifier: SubjectIdentifier;
  displayName?: string;
  givenName: string;
  sn: string;
  tin: string;
  ipAddress: string;
}

export interface Status {
  status: 'COMPLETE' | 'FAILED' | 'CANCELLED' | 'PENDING';
  substatus: string | null;
  message: string;
}

export interface ValidationInfo {
  signature: string;
  signatureFormat: 'xmldsig' | 'pkcs7' | 'jws';
  ocspResponse?: string;
}

export interface SignCollect {
  progressStatus: Status;
  attributes?: object;
  userInfo?: User;
  validationInfo?: ValidationInfo;
  transactionId: string;
  qrCode?: string;
}

export interface SignApiResponse {
  data: Sign;
  message: string;
}

export interface SignCollectApiResponse {
  data: SignCollect;
  message: string;
}

export interface Citizen {
  personId: string;
  givenname: string;
  lastname: string;
}

export interface CitizenApiResponse {
  data: Citizen;
  message: string;
}

export interface CitizenLookupDto {
  /**
   * @minLength 12
   * @maxLength 12
   */
  personnumber: string;
}

export interface DecisionAttachment {
  id: number;
  name: string;
  mimeType?: string;
  extension?: string;
}

export interface DecisionItem {
  id: string;
  source: 'PARTYASSETS' | 'CASEDATA' | 'BYGGR';
  title?: string;
  outcome?: string;
  decidedAt?: string;
  validFrom?: string;
  validTo?: string;
  errandId?: number;
  errandNumber?: string;
  mainDecision?: boolean;
  attachments: DecisionAttachment[];
}

export interface DocumentAttachment {
  id: string;
  name: string;
  category?: string;
  mimeType?: string;
}

export interface ByggrErrandDetails {
  caseNumber: string;
  description?: string;
  propertyDesignation?: string;
}

export interface DocumentItem {
  id: string;
  source: 'PARTYASSETS' | 'CASEDATA' | 'BYGGR';
  title: string;
  subtitle?: string;
  status?: 'ACTIVE' | 'EXPIRED' | 'BLOCKED' | 'TEMPORARY' | 'REVOKED';
  issued?: string;
  validTo?: string;
  decisions: DecisionItem[];
}

export interface SourceStatus {
  source: string;
  status: 'OK' | 'UNAVAILABLE';
}

export interface DocumentsOverview {
  documents: DocumentItem[];
  unlinkedDecisions: DecisionItem[];
  sources: SourceStatus[];
}

export interface DocumentsOverviewApiResponse {
  data: DocumentsOverview;
  message: string;
}

export interface DocumentDetails {
  attachments?: DocumentAttachment[];
  asset?: Asset;
  byggr?: ByggrErrandDetails;
  id: string;
  source: 'PARTYASSETS' | 'CASEDATA' | 'BYGGR';
  title: string;
  subtitle?: string;
  status?: 'ACTIVE' | 'EXPIRED' | 'BLOCKED' | 'TEMPORARY' | 'REVOKED';
  issued?: string;
  validTo?: string;
  decisions: DecisionItem[];
}

export interface DocumentDetailsApiResponse {
  data: DocumentDetails;
  message: string;
}
