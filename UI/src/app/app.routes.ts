import { Routes } from '@angular/router';
import { adminAuthGuard, adminGuestGuard } from './core/guards/admin-auth.guard';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

export const routes: Routes = [
  {
    path: 'admin/login',
    title: 'EXAMINE V2 — Admin Sign In',
    canActivate: [adminGuestGuard],
    loadComponent: () =>
      import('./features/admin/login/admin-login.component').then((m) => m.AdminLoginComponent),
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminAuthGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        title: 'EXAMINE V2 — Admin Dashboard',
        loadComponent: () =>
          import('./features/admin/dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent,
          ),
      },
      {
        path: 'categories',
        title: 'EXAMINE V2 — Product Categories',
        loadComponent: () =>
          import('./features/admin/categories/admin-categories.component').then(
            (m) => m.AdminCategoriesComponent,
          ),
      },
      {
        path: 'products',
        title: 'EXAMINE V2 — Products',
        loadComponent: () =>
          import('./features/admin/products/admin-products.component').then(
            (m) => m.AdminProductsComponent,
          ),
      },
      {
        path: 'inventory',
        title: 'EXAMINE V2 — Inventory',
        loadComponent: () =>
          import('./features/admin/inventory/admin-inventory.component').then(
            (m) => m.AdminInventoryComponent,
          ),
      },
      {
        path: 'inquiries',
        title: 'EXAMINE V2 — Product Inquiries',
        loadComponent: () =>
          import('./features/admin/inquiries/admin-inquiries.component').then(
            (m) => m.AdminInquiriesComponent,
          ),
      },
      {
        path: 'export-inquiries',
        title: 'EXAMINE V2 — Export Inquiries',
        loadComponent: () =>
          import('./features/admin/export-inquiries/admin-export-inquiries.component').then(
            (m) => m.AdminExportInquiriesComponent,
          ),
      },
      {
        path: 'content',
        title: 'EXAMINE V2 — Content & Knowledge',
        loadComponent: () =>
          import('./features/admin/content/admin-content.component').then(
            (m) => m.AdminContentComponent,
          ),
      },
      {
        path: '**',
        redirectTo: 'dashboard',
      },
    ],
  },
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'EXAMINE V2 — Home',
        loadComponent: () =>
          import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'products',
        title: 'EXAMINE V2 — Products',
        loadComponent: () =>
          import('./features/products/products.component').then((m) => m.ProductsComponent),
      },
      {
        path: 'products/:slug',
        title: 'EXAMINE V2 — Product Details',
        loadComponent: () =>
          import('./features/products/product-detail.component').then(
            (m) => m.ProductDetailComponent,
          ),
      },
      {
        path: 'services',
        title: 'EXAMINE V2 — Services',
        loadComponent: () =>
          import('./features/services/services.component').then((m) => m.ServicesComponent),
      },
      {
        path: 'about',
        title: 'EXAMINE V2 — About',
        loadComponent: () =>
          import('./features/about/about.component').then((m) => m.AboutComponent),
      },
      {
        path: 'infrastructure',
        title: 'EXAMINE V2 — Infrastructure',
        loadComponent: () =>
          import('./features/infrastructure/infrastructure.component').then(
            (m) => m.InfrastructureComponent,
          ),
      },
      {
        path: 'global-network',
        title: 'EXAMINE V2 — Global Network',
        loadComponent: () =>
          import('./features/global-network/global-network.component').then(
            (m) => m.GlobalNetworkComponent,
          ),
      },
      {
        path: 'gallery',
        title: 'EXAMINE V2 — Gallery',
        loadComponent: () =>
          import('./features/gallery/gallery.component').then((m) => m.GalleryComponent),
      },
      {
        path: 'insights',
        title: 'EXAMINE V2 — Insights',
        loadComponent: () =>
          import('./features/insights/insights.component').then((m) => m.InsightsComponent),
      },
      {
        path: 'insights/:slug',
        title: 'EXAMINE V2 — Article',
        loadComponent: () =>
          import('./features/content/article-detail.component').then(
            (m) => m.ArticleDetailComponent,
          ),
      },
      {
        path: 'blog',
        title: 'EXAMINE V2 — Blog',
        loadComponent: () =>
          import('./features/blog/blog.component').then((m) => m.BlogComponent),
      },
      {
        path: 'blog/:slug',
        title: 'EXAMINE V2 — Blog Article',
        loadComponent: () =>
          import('./features/content/article-detail.component').then(
            (m) => m.ArticleDetailComponent,
          ),
      },
      {
        path: 'contact',
        title: 'EXAMINE V2 — Contact',
        loadComponent: () =>
          import('./features/contact/contact.component').then((m) => m.ContactComponent),
      },
      {
        path: 'design-system',
        title: 'EXAMINE V2 — Design System Preview',
        loadComponent: () =>
          import('./features/design-system/design-system.component').then(
            (m) => m.DesignSystemComponent,
          ),
      },
      {
        path: 'components-preview',
        title: 'EXAMINE V2 — Shared Components Preview',
        loadComponent: () =>
          import('./features/components-preview/components-preview.component').then(
            (m) => m.ComponentsPreviewComponent,
          ),
      },
      {
        path: 'hero-prototype',
        title: 'EXAMINE V2 — 3D Maritime Prototype',
        loadComponent: () =>
          import('./features/hero-prototype/hero-prototype.component').then(
            (m) => m.HeroPrototypeComponent,
          ),
      },
      {
        path: '**',
        title: 'EXAMINE V2 — Page Not Found',
        loadComponent: () =>
          import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
];
