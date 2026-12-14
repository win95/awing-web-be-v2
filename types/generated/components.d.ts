import type { Schema, Struct } from '@strapi/strapi';

export interface ElementsCta extends Struct.ComponentSchema {
  collectionName: 'components_elements_ctas';
  info: {
    description: 'Call to action button or link';
    displayName: 'CTA';
    icon: 'cursor';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    target: Schema.Attribute.Enumeration<['_self', '_blank']> &
      Schema.Attribute.DefaultTo<'_self'>;
    url: Schema.Attribute.String & Schema.Attribute.Required;
    variant: Schema.Attribute.Enumeration<
      ['primary', 'secondary', 'outline', 'ghost', 'link']
    > &
      Schema.Attribute.DefaultTo<'primary'>;
  };
}

export interface ElementsFeatureItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_feature_items';
  info: {
    displayName: 'Feature Item';
    icon: 'check-circle';
  };
  attributes: {
    description: Schema.Attribute.Text;
    icon: Schema.Attribute.Media<'images'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsNavLink extends Struct.ComponentSchema {
  collectionName: 'components_elements_nav_links';
  info: {
    displayName: 'Nav Link';
    icon: 'link';
  };
  attributes: {
    isExternal: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsOfficeItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_office_items';
  info: {
    displayName: 'Office Item';
    icon: 'building';
  };
  attributes: {
    address: Schema.Attribute.Text & Schema.Attribute.Required;
    city: Schema.Attribute.String & Schema.Attribute.Required;
    email: Schema.Attribute.Email;
    isHeadquarters: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    phone: Schema.Attribute.String;
  };
}

export interface ElementsSocialLink extends Struct.ComponentSchema {
  collectionName: 'components_elements_social_links';
  info: {
    displayName: 'Social Link';
    icon: 'share-alt';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    platform: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsStatItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_stat_items';
  info: {
    displayName: 'Stat Item';
    icon: 'chart-pie';
  };
  attributes: {
    description: Schema.Attribute.String;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    unit: Schema.Attribute.String;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsStats extends Struct.ComponentSchema {
  collectionName: 'components_elements_stats';
  info: {
    description: 'Key statistics collection';
    displayName: 'Stats';
    icon: 'chart-bar';
  };
  attributes: {
    items: Schema.Attribute.Component<'elements.stat-item', true>;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface ElementsStepItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_step_items';
  info: {
    displayName: 'Step Item';
    icon: 'list-ol';
  };
  attributes: {
    description: Schema.Attribute.Text;
    icon: Schema.Attribute.Media<'images'>;
    stepNumber: Schema.Attribute.String & Schema.Attribute.Required;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsFooter extends Struct.ComponentSchema {
  collectionName: 'components_sections_footers';
  info: {
    displayName: 'Footer';
    icon: 'window-minimize';
  };
  attributes: {
    copyright: Schema.Attribute.String;
    disclaimer: Schema.Attribute.Text;
    links: Schema.Attribute.Component<'elements.nav-link', true>;
  };
}

export interface SectionsHeader extends Struct.ComponentSchema {
  collectionName: 'components_sections_headers';
  info: {
    displayName: 'Header';
    icon: 'window-maximize';
  };
  attributes: {
    cta: Schema.Attribute.Component<'elements.cta', false>;
    logo: Schema.Attribute.Media<'images'>;
    navLinks: Schema.Attribute.Component<'elements.nav-link', true>;
  };
}

export interface SectionsHero extends Struct.ComponentSchema {
  collectionName: 'components_sections_heroes';
  info: {
    description: 'Page hero banner';
    displayName: 'Hero Section';
    icon: 'heading';
  };
  attributes: {
    badge: Schema.Attribute.String;
    ctas: Schema.Attribute.Component<'elements.cta', true>;
    media: Schema.Attribute.Media<'images' | 'videos'>;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsHowToPlan extends Struct.ComponentSchema {
  collectionName: 'components_sections_how_to_plans';
  info: {
    description: 'Step by step planning guidance';
    displayName: 'How To Plan Section';
    icon: 'clipboard-list';
  };
  attributes: {
    cta: Schema.Attribute.Component<'elements.cta', false>;
    description: Schema.Attribute.Text;
    steps: Schema.Attribute.Component<'elements.step-item', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsLeadForm extends Struct.ComponentSchema {
  collectionName: 'components_sections_lead_forms';
  info: {
    description: 'Embedded lead capture form';
    displayName: 'Lead Form Section';
    icon: 'envelope-open-text';
  };
  attributes: {
    ctaText: Schema.Attribute.String & Schema.Attribute.DefaultTo<'Submit'>;
    formType: Schema.Attribute.Enumeration<
      ['contact', 'consultation', 'event', 'demo', 'download']
    > &
      Schema.Attribute.DefaultTo<'contact'>;
    subtitle: Schema.Attribute.Text;
    successMessage: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsOpportunity extends Struct.ComponentSchema {
  collectionName: 'components_sections_opportunities';
  info: {
    displayName: 'Opportunity Section';
    icon: 'lightbulb';
  };
  attributes: {
    description: Schema.Attribute.Text;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    keyPoints: Schema.Attribute.Component<'elements.feature-item', true>;
    stats: Schema.Attribute.Component<'elements.stats', false>;
  };
}

export interface SectionsShowcase extends Struct.ComponentSchema {
  collectionName: 'components_sections_showcases';
  info: {
    description: 'Product or creative showcase';
    displayName: 'Showcase Section';
    icon: 'images';
  };
  attributes: {
    cta: Schema.Attribute.Component<'elements.cta', false>;
    description: Schema.Attribute.Text;
    gallery: Schema.Attribute.Media<'images' | 'videos', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsSolutions extends Struct.ComponentSchema {
  collectionName: 'components_sections_solutions';
  info: {
    displayName: 'Solutions Section';
    icon: 'puzzle-piece';
  };
  attributes: {
    cta: Schema.Attribute.Component<'elements.cta', false>;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedMedia extends Struct.ComponentSchema {
  collectionName: 'components_shared_media';
  info: {
    displayName: 'Media';
    icon: 'file-video';
  };
  attributes: {
    file: Schema.Attribute.Media<'images' | 'files' | 'videos'>;
  };
}

export interface SharedQuote extends Struct.ComponentSchema {
  collectionName: 'components_shared_quotes';
  info: {
    displayName: 'Quote';
    icon: 'indent';
  };
  attributes: {
    body: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface SharedRichText extends Struct.ComponentSchema {
  collectionName: 'components_shared_rich_texts';
  info: {
    description: '';
    displayName: 'Rich text';
    icon: 'align-justify';
  };
  attributes: {
    body: Schema.Attribute.RichText;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: '';
    displayName: 'Seo';
    icon: 'allergies';
    name: 'Seo';
  };
  attributes: {
    metaDescription: Schema.Attribute.Text & Schema.Attribute.Required;
    metaTitle: Schema.Attribute.String & Schema.Attribute.Required;
    shareImage: Schema.Attribute.Media<'images'>;
  };
}

export interface SharedSlider extends Struct.ComponentSchema {
  collectionName: 'components_shared_sliders';
  info: {
    description: '';
    displayName: 'Slider';
    icon: 'address-book';
  };
  attributes: {
    files: Schema.Attribute.Media<'images', true>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'elements.cta': ElementsCta;
      'elements.feature-item': ElementsFeatureItem;
      'elements.nav-link': ElementsNavLink;
      'elements.office-item': ElementsOfficeItem;
      'elements.social-link': ElementsSocialLink;
      'elements.stat-item': ElementsStatItem;
      'elements.stats': ElementsStats;
      'elements.step-item': ElementsStepItem;
      'sections.footer': SectionsFooter;
      'sections.header': SectionsHeader;
      'sections.hero': SectionsHero;
      'sections.how-to-plan': SectionsHowToPlan;
      'sections.lead-form': SectionsLeadForm;
      'sections.opportunity': SectionsOpportunity;
      'sections.showcase': SectionsShowcase;
      'sections.solutions': SectionsSolutions;
      'shared.media': SharedMedia;
      'shared.quote': SharedQuote;
      'shared.rich-text': SharedRichText;
      'shared.seo': SharedSeo;
      'shared.slider': SharedSlider;
    }
  }
}
