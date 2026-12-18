// Selección de proyectos propios. Las imágenes de producto usan datos de prueba.
window.portfolioProjects = [
  {
    title: 'NYCOM OS TPV',
    edition: 'TPV',
    subtitle: 'Un TPV para bares y restaurantes pequeños: de la mesa a cocina, con la comanda visible en ambos lados.',
    category: 'Producto propio · Hostelería',
    kind: 'tpv',
    description: 'El reto es reunir el trabajo de sala, el seguimiento de pedidos y el control de caja sin perder de vista lo que está pasando durante el servicio. En la ficha se muestran la sala en Windows, la caja del piloto y la vista de finanzas.',
    next: 'Las capturas proceden de una demo y un piloto con datos ficticios. La marca se ha actualizado en el portafolio; no muestran cobros reales ni una instalación en producción.',
    tags: ['React', 'Express', 'SQLite'],
    image: 'assets/nycom-tpv-resumen.png',
    imageWidth: 1280, imageHeight: 900,
    imageAlt: 'Resumen del servicio con métricas y estado de pedidos de demostración',
    caption: 'Resumen del servicio · Datos de prueba',
    shots: [
      { src: 'assets/nycom-tpv-sala.png', width: 984, height: 911, brand: 'windows', caption: 'Sala en Windows', alt: 'Vista de sala con dos mesas libres en un restaurante ficticio' },
      { src: 'assets/nycom-tpv-caja.png', width: 1280, height: 900, brand: 'pilot', caption: 'Caja y turno · Piloto técnico', alt: 'Turno abierto con fondo inicial y cobros simulados' },
      { src: 'assets/nycom-tpv-finanzas.png', width: 1280, height: 900, brand: 'sidebar', caption: 'Finanzas · Datos de prueba', alt: 'Vista de movimientos de demostración y cierre de caja' }
    ]
  },
  {
    title: 'NYCOM OS CRM',
    edition: 'CRM',
    subtitle: 'Clientes, oportunidades y presupuestos en un solo sitio, sin perder de vista el próximo seguimiento.',
    category: 'Producto propio · Gestión comercial',
    kind: 'crm',
    description: 'Estoy desarrollando un espacio para consultar la ficha de cada cliente y dar seguimiento a sus oportunidades y presupuestos. La idea es separar el trabajo comercial de la ejecución del proyecto.',
    next: 'La imagen muestra una versión anterior del producto, cuando aún se llamaba CompanyOS, con datos ficticios. El CRM sigue en desarrollo.',
    tags: ['CRM', 'Clientes', 'Presupuestos'],
    image: 'assets/portfolio-crm-clientes.webp',
    imageWidth: 1100, imageHeight: 422,
    imageAlt: 'Vista del listado de clientes del CRM con datos de prueba',
    caption: 'Listado de clientes · Datos de prueba'
  },
  {
    title: 'SoftBrava',
    site: 'https://softbravasl.es/',
    subtitle: 'La web de un estudio de software, diseñada para que se entienda qué ofrece antes de llegar al contacto.',
    category: 'Web propia · Diseño UX/UI',
    kind: 'web',
    description: 'Organicé el sitio alrededor de los servicios del estudio: desarrollo web, aplicaciones y SEO. Cada bloque presenta una necesidad del cliente y explica cómo se puede resolver.',
    next: 'La captura enseña la sección de servicios de una versión de SoftBrava. No contiene trabajos ni marcas de clientes.',
    tags: ['Diseño responsive', 'UX/UI', 'SEO'],
    image: 'assets/portfolio-softbrava-servicios.webp',
    imageWidth: 1200, imageHeight: 355,
    imageAlt: 'Sección de servicios web y software de SoftBrava',
    caption: 'La web del estudio · Sección de servicios'
  }
];
