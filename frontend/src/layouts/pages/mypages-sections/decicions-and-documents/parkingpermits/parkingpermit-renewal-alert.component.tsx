import { useContext } from 'react';
import { AssetsContext } from '../asset-layout.component';
import dayjs from 'dayjs';
import { Icon } from '@sk-web-gui/react';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function ParkingPermitRenewalAlert() {
  const { t } = useTranslation('decisions');
  const { assetData } = useContext(AssetsContext);

  const prettyEndDate = dayjs(assetData?.validTo).format('D MMMM YYYY');
  const pastTense = dayjs(assetData?.validTo).isBefore(dayjs())
    ? t('decisions:parkingPermit.expired')
    : t('decisions:parkingPermit.expiring');

  return (
    <div className="py-8 pl-14 pr-12 border-1 border-vattjom-surface-primary rounded-12 bg-vattjom-background-100 flex gap-40">
      <div className="flex flex-col desktop:flex-row gap-12">
        <div className="mt-6 mb-0">
          <Icon color="vattjom" icon={<Info />} />
        </div>
        <p className="my-6">
          {t('decisions:parkingPermit.renewal.alertDescription', { pastTense, date: prettyEndDate })}
        </p>
      </div>
    </div>
  );
}
