import { SettingsWorkspace } from '../restaurant-settings/SettingsWorkspace';
import { useBackAction, useHistoryViewState } from '../../shared/ExactBackNavigation';
import { ArrowLeft } from 'lucide-react';
import type {
  Cabin,
  CatalogTag,
  Category,
  Product,
  Restaurant,
  ThemeSettings
} from '../../entities/models';
import type { RestaurantDeliverySettings } from '../../shared/api/restaurantOrdersApi';
import type { RestaurantPaymentSettings } from '../../shared/paymentSettings';
import type { PhotoQualitySettings } from '../../shared/photoQuality';
import {
  DesignSettingsHome,
  PhotoQualitySettingsScreen,
  ThemeSettingsScreen
} from '../design-settings';
import {
  BackupSettings,
  CategoriesSettings,
  DeliverySettingsCard,
  PaymentSettingsCard,
  ProfileSettings,
  SettingsHub
} from '../restaurant-settings';
import type { CatalogBackupPayload } from '../restaurant-settings/catalogAdminModel';

export type ExistingRestaurantSettingsView =
  | 'home'
  | 'profile'
  | 'design'
  | 'theme'
  | 'photo-quality'
  | 'categories'
  | 'payments'
  | 'backup'
  | 'delivery';

type SettingsCatalogTab = 'tags' | 'cabins' | 'categories';
type CategoryEditorMode = 'list' | 'edit' | 'add';
type CabinEditorMode = 'list' | 'edit' | 'add';

export function ExistingRestaurantSettingsPage({
  initialView = 'home',
  catalogSlug,
  restaurant,
  categories,
  cabins,
  tags,
  products,
  theme,
  photoQuality,
  paymentSettings,
  deliverySettings,
  onSaveRestaurant,
  onSaveCategories,
  onSaveCabins,
  onSaveTags,
  onSaveTheme,
  onSavePhotoQuality,
  onSavePayments,
  onSaveDelivery,
  onImport,
  onSignOut
}: {
  initialView?: ExistingRestaurantSettingsView;
  catalogSlug: string;
  restaurant: Restaurant;
  categories: Category[];
  cabins: Cabin[];
  tags: CatalogTag[];
  products: Product[];
  theme: ThemeSettings;
  photoQuality: PhotoQualitySettings;
  paymentSettings: RestaurantPaymentSettings;
  deliverySettings: RestaurantDeliverySettings;
  onSaveRestaurant: (restaurant: Restaurant) => void | Promise<void>;
  onSaveCategories: (categories: Category[]) => void;
  onSaveCabins: (cabins: Cabin[]) => void;
  onSaveTags: (tags: CatalogTag[]) => void;
  onSaveTheme: (patch: Partial<ThemeSettings>) => void;
  onSavePhotoQuality: (settings: PhotoQualitySettings) => Promise<void>;
  onSavePayments: (settings: RestaurantPaymentSettings) => void | Promise<void>;
  onSaveDelivery: (settings: RestaurantDeliverySettings) => void | Promise<void>;
  onImport: (payload: CatalogBackupPayload) => void;
  onSignOut: () => void;
}) {
  const [view, setView] = useHistoryViewState<ExistingRestaurantSettingsView>('existing.settings.view', initialView);
  const [catalogTab, setCatalogTab] = useHistoryViewState<SettingsCatalogTab>('existing.settings.tab', 'categories');
  const [categoryEditor, setCategoryEditor] = useHistoryViewState<{ mode: CategoryEditorMode; id?: string }>('existing.settings.category', { mode: 'list' });
  const [cabinEditor, setCabinEditor] = useHistoryViewState<{ mode: CabinEditorMode; id?: string }>('existing.settings.cabin', { mode: 'list' });

  const back = useBackAction(() => {
    if (view === 'categories' && catalogTab === 'cabins' && cabinEditor.mode !== 'list') { setCabinEditor({ mode: 'list' }); return; }
    if (view === 'categories' && categoryEditor.mode !== 'list') { setCategoryEditor({ mode: 'list' }); return; }
    setView(view === 'theme' || view === 'photo-quality' ? 'design' : 'home');
  });
  const content = () => {
  if (view === 'home') {
    return (
      <SettingsHub
        onProfile={() => setView('profile')}
        onDesign={() => setView('design')}
        onCategories={() => {
          setCatalogTab('categories');
          setView('categories');
        }}
        onSeating={() => {
          setCatalogTab('cabins');
          setCabinEditor({ mode: 'list' });
          setView('categories');
        }}
        onPayments={() => setView('payments')}
        onImport={() => setView('backup')}
        onDelivery={() => setView('delivery')}
        onLogout={onSignOut}
      />
    );
  }

  if (view === 'delivery') {
    return (
      <DeliverySettingsCard
        catalogSlug={catalogSlug}
        settings={deliverySettings}
        onSave={onSaveDelivery}
        onOpenBackup={() => setView('backup')}
        onBack={back}
      />
    );
  }

  return (
    <section className="existing-restaurant-settings">
      <button className="ra-back-button" type="button" onClick={back}>
        <ArrowLeft />
        Вернуться к настройкам
      </button>

      <h1 className="settings-view-title">{({ profile: 'Профиль ресторана', design: 'Дизайн приложения', theme: 'Тема', 'photo-quality': 'Качество фотографий', categories: 'Параметры и категории', payments: 'Платежи', backup: 'Импорт и экспорт' } as Record<string, string>)[view]}</h1>
      {view === 'profile' && <ProfileSettings restaurant={restaurant} onSave={onSaveRestaurant} />}
      {view === 'design' && (
        <DesignSettingsHome
          onOpenTheme={() => setView('theme')}
          onOpenPhotoQuality={() => setView('photo-quality')}
        />
      )}
      {view === 'theme' && <ThemeSettingsScreen theme={theme} onChange={onSaveTheme} />}
      {view === 'photo-quality' && (
        <PhotoQualitySettingsScreen products={products} value={photoQuality} onSave={onSavePhotoQuality} />
      )}
      {view === 'categories' && (
        <CategoriesSettings
          categories={categories}
          cabins={cabins}
          tags={tags}
          products={products}
          activeTab={catalogTab}
          onTabChange={(tab) => {
            setCatalogTab(tab);
            setCategoryEditor({ mode: 'list' });
            setCabinEditor({ mode: 'list' });
          }}
          mode={categoryEditor.mode}
          editingId={categoryEditor.id}
          cabinMode={cabinEditor.mode}
          editingCabinId={cabinEditor.id}
          onModeChange={(mode, id) => setCategoryEditor({ mode, id })}
          onCabinModeChange={(mode, id) => setCabinEditor({ mode, id })}
          onChangeCategories={onSaveCategories}
          onChangeCabins={onSaveCabins}
          onChangeTags={onSaveTags}
        />
      )}
      {view === 'payments' && (
        <PaymentSettingsCard slug={catalogSlug} settings={paymentSettings} onSave={onSavePayments} />
      )}
      {view === 'backup' && (
        <BackupSettings
          restaurant={restaurant}
          categories={categories}
          cabins={cabins}
          tags={tags}
          products={products}
          theme={theme}
          onImport={onImport}
        />
      )}
    </section>
  );
  };
  return <SettingsWorkspace active={view === 'theme' || view === 'photo-quality' ? 'design' : view}
    items={[{ id: 'home', label: 'Все настройки' }, { id: 'profile', label: 'Профиль' },
      { id: 'categories', label: 'Категории и зал' }, { id: 'design', label: 'Дизайн и фотографии' },
      { id: 'payments', label: 'Платежи' }, { id: 'delivery', label: 'Доставка и заказы' },
      { id: 'backup', label: 'Импорт и экспорт' }]}
    onNavigate={(id) => setView(id as ExistingRestaurantSettingsView)}>{content()}</SettingsWorkspace>;

}
