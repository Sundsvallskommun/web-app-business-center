import { AotContact } from '@/interfaces/asset.interface';
import { IsEmail, Matches, MaxLength } from 'class-validator';

export class AotContactDto implements Required<AotContact> {
  @Matches(/^(?=(?:\D*\d){7})(?:\+|0)[0-9\s-]{6,19}$/)
  phoneNumber!: string;

  @IsEmail()
  @MaxLength(254)
  emailAddress!: string;
}
