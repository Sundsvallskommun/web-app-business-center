import { AotContact, AotResponsiblePerson } from '@/interfaces/asset.interface';
import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class AotContactDto implements Required<AotContact> {
  @Matches(/^(?=(?:\D*\d){7})[+0][0-9\s-]{6,19}$/)
  phoneNumber!: string;

  @IsEmail()
  @MaxLength(254)
  emailAddress!: string;
}

export class AotResponsiblePersonDto implements Required<Pick<AotResponsiblePerson, 'firstName' | 'lastName' | 'dateOfBirth'>> {
  @Matches(/\S/)
  @MaxLength(100)
  firstName!: string;

  @Matches(/\S/)
  @MaxLength(100)
  lastName!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateOfBirth!: string;
}

/**
 * A responsible person already in the list, named by what is stored of it. A stored person may
 * lack a name or a date of birth, and has to be removable all the same.
 */
export class AotStoredResponsiblePersonDto implements Pick<AotResponsiblePerson, 'firstName' | 'lastName' | 'dateOfBirth'> {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  dateOfBirth?: string;
}
