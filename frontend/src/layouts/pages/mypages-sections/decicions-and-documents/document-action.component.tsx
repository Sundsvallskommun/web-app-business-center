'use client';

import { findAssetAction, getAssetActions } from '@services/asset-service';
import { redirect } from 'next/navigation';
import { useContext } from 'react';
import { AssetsContext } from './asset-layout.component';
import { useDocumentRoutes } from './document-actions.component';
import ParkingPermitLost from './parkingpermits/parkingpermit-lost.component';
import ParkingPermitRenewal from './parkingpermits/parkingpermit-renewal.component';

export default function DocumentAction({ path }: Readonly<{ path: string }>) {
  const { document, assetData } = useContext(AssetsContext);
  const { documentRoute, close } = useDocumentRoutes(document?.id ?? '');

  if (!document) return null;

  const action = findAssetAction(path);
  if (!action || !getAssetActions(assetData).includes(action)) redirect(documentRoute);

  switch (action) {
    case 'PERMIT_RENEWAL':
      return <ParkingPermitRenewal setIsEditing={close} />;
    case 'LOST_PERMIT':
      return <ParkingPermitLost setIsEditing={close} />;
  }
}
