import {
  ByggrErrandDetails as ByggrErrandDetailsType,
  DecisionAttachment as DecisionAttachmentType,
  DecisionItem as DecisionItemType,
  DocumentAttachment as DocumentAttachmentType,
  DocumentDetails as DocumentDetailsType,
  DocumentItem as DocumentItemType,
  DocumentsOverview as DocumentsOverviewType,
  DocumentSource,
  DocumentStatus,
  DOCUMENT_SOURCES,
  DOCUMENT_STATUSES,
  SourceStatus as SourceStatusType,
} from '@/interfaces/document.interface';
import { ApiResponse } from '@/interfaces/service';
import { Asset } from '@/responses/asset.response';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

const SOURCE_STATUSES = ['OK', 'UNAVAILABLE'] as const;

class DecisionAttachment implements DecisionAttachmentType {
  @IsInt()
  id!: number;
  @IsString()
  name!: string;
  @IsString()
  @IsOptional()
  mimeType?: string;
  @IsString()
  @IsOptional()
  extension?: string;
}

class DecisionItem implements DecisionItemType {
  @IsString()
  id!: string;
  @IsIn(DOCUMENT_SOURCES)
  source!: DocumentSource;
  @IsString()
  @IsOptional()
  title?: string;
  @IsString()
  @IsOptional()
  outcome?: string;
  @IsString()
  @IsOptional()
  decidedAt?: string;
  @IsString()
  @IsOptional()
  validFrom?: string;
  @IsString()
  @IsOptional()
  validTo?: string;
  @IsInt()
  @IsOptional()
  errandId?: number;
  @IsString()
  @IsOptional()
  errandNumber?: string;
  @IsBoolean()
  @IsOptional()
  mainDecision?: boolean;
  @ValidateNested({ each: true })
  @Type(() => DecisionAttachment)
  attachments!: DecisionAttachment[];
}

class DocumentAttachment implements DocumentAttachmentType {
  @IsString()
  id!: string;
  @IsString()
  name!: string;
  @IsString()
  @IsOptional()
  category?: string;
  @IsString()
  @IsOptional()
  mimeType?: string;
}

class ByggrErrandDetails implements ByggrErrandDetailsType {
  @IsString()
  caseNumber!: string;
  @IsString()
  @IsOptional()
  description?: string;
  @IsString()
  @IsOptional()
  propertyDesignation?: string;
}

class DocumentItem implements DocumentItemType {
  @IsString()
  id!: string;
  @IsIn(DOCUMENT_SOURCES)
  source!: DocumentSource;
  @IsString()
  title!: string;
  @IsString()
  @IsOptional()
  subtitle?: string;
  @IsIn(DOCUMENT_STATUSES)
  @IsOptional()
  status?: DocumentStatus;
  @IsString()
  @IsOptional()
  issued?: string;
  @IsString()
  @IsOptional()
  validTo?: string;
  @ValidateNested({ each: true })
  @Type(() => DecisionItem)
  decisions!: DecisionItem[];
}

class SourceStatus implements SourceStatusType {
  @IsString()
  source!: string;
  @IsIn(SOURCE_STATUSES)
  status!: (typeof SOURCE_STATUSES)[number];
}

class DocumentsOverview implements DocumentsOverviewType {
  @ValidateNested({ each: true })
  @Type(() => DocumentItem)
  documents!: DocumentItem[];
  @ValidateNested({ each: true })
  @Type(() => DecisionItem)
  unlinkedDecisions!: DecisionItem[];
  @ValidateNested({ each: true })
  @Type(() => SourceStatus)
  sources!: SourceStatus[];
}

export class DocumentsOverviewApiResponse implements ApiResponse<DocumentsOverviewType> {
  @ValidateNested()
  @Type(() => DocumentsOverview)
  data!: DocumentsOverview;
  @IsString()
  message!: string;
}

class DocumentDetails extends DocumentItem implements DocumentDetailsType {
  @ValidateNested({ each: true })
  @Type(() => DocumentAttachment)
  @IsOptional()
  attachments?: DocumentAttachment[];
  @ValidateNested()
  @Type(() => Asset)
  @IsOptional()
  asset?: Asset;
  @ValidateNested()
  @Type(() => ByggrErrandDetails)
  @IsOptional()
  byggr?: ByggrErrandDetails;
}

export class DocumentDetailsApiResponse implements ApiResponse<DocumentDetailsType> {
  @ValidateNested()
  @Type(() => DocumentDetails)
  data!: DocumentDetails;
  @IsString()
  message!: string;
}
