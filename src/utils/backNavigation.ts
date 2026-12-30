import { BookingStage, SidebarPage } from '../types';

export interface BackNavSnapshot {
  exitConfirmOpen: boolean;
  hasRatingModal: boolean;
  hasPendingRideQris: boolean;
  paymentModalOpen: boolean;
  filterModalOpen: boolean;
  driverRegModalOpen: boolean;
  cityPickerOpen: boolean;
  fingerprintSetupPromptOpen: boolean;
  fingerprintLockOpen: boolean;
  sessionGateOpen: boolean;
  forceSwitchAccountForm: boolean;
  showOnboarding: boolean;
  onboardingStep: string;
  hasSavedAccount: boolean;
  sidebarOpen: boolean;
  secondaryPage: SidebarPage | null;
  stage: BookingStage;
  stageHistory: BookingStage[];
  selectedVehicle?: 'motor' | 'mobil' | 'kurir' | string;
  lastHomeBackAt?: number;
  now?: number;
  doubleBackWindowMs?: number;
}

export type BackAction =
  | { type: 'close_exit_confirm' }
  | { type: 'close_rating_modal' }
  | { type: 'close_ride_qris' }
  | { type: 'close_payment_modal' }
  | { type: 'close_filter_modal' }
  | { type: 'close_driver_reg_modal' }
  | { type: 'close_city_picker' }
  | { type: 'skip_fingerprint_setup' }
  | { type: 'locked_noop' }
  | { type: 'cancel_switch_account' }
  | { type: 'onboarding_welcome' }
  | { type: 'close_onboarding' }
  | { type: 'close_sidebar' }
  | { type: 'close_secondary_page' }
  | { type: 'navigate_stage'; target: BookingStage; nextHistory: BookingStage[]; leavingDriver?: boolean; leavingAdmin?: boolean }
  | { type: 'double_back_warn' }
  | { type: 'exit_app_now' }
  | { type: 'open_exit_confirm' };

function fallbackParentStage(stage: BookingStage, selectedVehicle?: string): BookingStage {
  switch (stage) {
    case 'courier_details':
      return 'courier_map';
    case 'fare_offer':
      return selectedVehicle === 'kurir' ? 'courier_map' : 'route_search';
    case 'driver_bids':
      return 'fare_offer';
    case 'active_trip':
    case 'route_search':
    case 'courier_map':
    case 'food':
    case 'desain':
    case 'driver':
    case 'admin':
    default:
      return 'home';
  }
}

/**
 * Resolves the exact Android Back button action in strict priority order:
 * 1) Close topmost modal / sheet / sidebar / secondary page first
 * 2) Step back through stage history (or logical parent stage)
 * 3) Only at main Home screen (no overlays open), open exit confirmation
 */
export function resolveBackAction(state: BackNavSnapshot): BackAction {
  if (state.exitConfirmOpen) return { type: 'close_exit_confirm' };
  if (state.hasRatingModal) return { type: 'close_rating_modal' };
  if (state.hasPendingRideQris) return { type: 'close_ride_qris' };
  if (state.paymentModalOpen) return { type: 'close_payment_modal' };
  if (state.filterModalOpen) return { type: 'close_filter_modal' };
  if (state.driverRegModalOpen) return { type: 'close_driver_reg_modal' };
  if (state.cityPickerOpen) return { type: 'close_city_picker' };
  if (state.fingerprintSetupPromptOpen) return { type: 'skip_fingerprint_setup' };
  if (state.fingerprintLockOpen) return { type: 'locked_noop' };

  if (state.sessionGateOpen) {
    if (state.forceSwitchAccountForm) return { type: 'cancel_switch_account' };
    return { type: 'open_exit_confirm' };
  }

  if (state.showOnboarding) {
    if (state.onboardingStep !== 'welcome') return { type: 'onboarding_welcome' };
    if (state.hasSavedAccount) return { type: 'close_onboarding' };
    return { type: 'open_exit_confirm' };
  }

  if (state.sidebarOpen) return { type: 'close_sidebar' };
  if (state.secondaryPage !== null) return { type: 'close_secondary_page' };

  if (state.stage !== 'home') {
    const trimmed = [...state.stageHistory];
    while (trimmed.length > 0 && trimmed[trimmed.length - 1] === state.stage) {
      trimmed.pop();
    }
    const target =
      trimmed.length > 0 ? trimmed.pop()! : fallbackParentStage(state.stage, state.selectedVehicle);
    return {
      type: 'navigate_stage',
      target,
      nextHistory: trimmed,
      leavingDriver: state.stage === 'driver',
      leavingAdmin: state.stage === 'admin',
    };
  }

  const now = state.now ?? 0;
  const last = state.lastHomeBackAt ?? 0;
  const windowMs = state.doubleBackWindowMs ?? 2200;
  if (last > 0 && now - last >= 0 && now - last <= windowMs) {
    return { type: 'exit_app_now' };
  }
  return { type: 'double_back_warn' };
}
