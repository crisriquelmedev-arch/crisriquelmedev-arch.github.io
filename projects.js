// Añade aquí cada proyecto. Solo incorpora enlaces reales cuando estén disponibles.
window.portfolioProjects = [
  {
    title: 'TaskOps',
    subtitle: 'Una API para gestionar tareas',
    category: 'Backend',
    kind: 'api',
    description:
      'Quiero diseñar una API que permita crear tareas, consultarlas y cambiar su estado. Es mi forma de practicar cómo se guarda un cambio y cómo se comprueba que las reglas se cumplen.',
    next: 'Definir una tarea y sus estados. Empezar por guardar y consultar tareas y añadir pruebas de los casos válidos y de error.',
    tags: ['Java', 'Spring Boot', 'Base de datos', 'Tests'],
    code: 'GET /api/tasks',
    label: 'PETICIÓN A LA API'
  },
  {
    title: 'Dashboard Metrics',
    subtitle: 'Un panel de métricas con PHP y MySQL',
    category: 'Desarrollo web',
    kind: 'metrics',
    description:
      'Quiero practicar cómo pasan los datos de MySQL a una pantalla en PHP. El reto es que cada métrica se entienda y que su cálculo se pueda comprobar.',
    next: 'Elegir dos métricas, anotar cómo se calculan y montar una primera pantalla con datos ficticios.',
    tags: ['PHP', 'MySQL', 'Nginx', 'Docker'],
    code: 'data → insight',
    label: 'MÉTRICAS DE EJEMPLO'
  },
  {
    title: 'RunningApp',
    subtitle: 'Un registro de entrenamientos en C#',
    category: 'Aplicación en C#',
    kind: 'running',
    description:
      'Quiero anotar mis entrenamientos y poder consultar las sesiones anteriores. El proyecto me sirve para practicar C# con datos que conozco: fecha, distancia y tiempo de carrera.',
    next: 'Definir qué datos necesita cada sesión y probar el registro y la consulta del historial.',
    tags: ['C#', 'Modelado', 'Persistencia'],
    code: 'session.add(run)',
    label: 'REGISTRO DE SESIONES'
  }
];
