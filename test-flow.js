const API_URL = 'http://127.0.0.1:3002/api';

const fetchWithTimeout = async (url, options = {}) => {
    const { timeout = 5000 } = options;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw error;
    }
};

async function run() {
    console.log('--- 1. Testing Project Creation ---');
    const projectRes = await fetchWithTimeout(`${API_URL}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: 'Proyecto Test Beta',
            cliente: 'Constructora Alfa',
            ubicacion: 'Caracas, Venezuela',
            horarioSemanalDiurno: true,
            horarioSemanalNocturno: false,
            horarioFindeDiurno: false,
            horarioFindeNocturno: false,
            diasSeleccionados: JSON.stringify(['LUN', 'MAR', 'MIE', 'JUE', 'VIE'])
        })
    });
    const project = await projectRes.json();
    console.log('Project Created:', project);

    if (!project.id) throw new Error('Failed to create project');
    const projectId = project.id;

    console.log('\n--- 2. Testing Space Creation ---');
    const spaceRes = await fetchWithTimeout(`${API_URL}/projects/${projectId}/spaces`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: 'Planta Baja',
            area: 120,
            perimetro: 45
        })
    });
    const space = await spaceRes.json();
    console.log('Space Created:', space);

    if (!space.id) throw new Error('Failed to create space');
    const spaceId = space.id;

    console.log('\n--- 3. Create Activity Template ---');
    const tplRes = await fetchWithTimeout(`${API_URL}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: 'Vaciado de Losa',
            categoria: 'CON',
            descripcion: 'Vaciado de losa de concreto',
            arquetipo: 'AREA',
            rendimientoM2Dia: 50,
        })
    });
    const template = await tplRes.json();
    console.log('Template Created:', template);

    console.log('\n--- 4. Assign Task to Space ---');
    const taskRes = await fetchWithTimeout(`${API_URL}/spaces/${spaceId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            nombre: 'Vaciado Planta Baja',
            templateId: template.id,
            duracionDias: 2
        })
    });
    const task = await taskRes.json();
    console.log('Task Created:', task);

    console.log('\n--- 5. Get Project Full Structure ---');
    const projectsRes = await fetchWithTimeout(`${API_URL}/projects`);
    const projectsList = await projectsRes.json();
    const myProject = projectsList.find(p => p.id === projectId);

    console.log('Final Validation:');
    console.log(`Spaces count: ${myProject.espacios?.length}`);
    if (myProject.espacios && myProject.espacios.length > 0) {
        console.log(`Tasks in first space: ${myProject.espacios[0].tareas?.length}`);
    }
}

run().catch(console.error);
