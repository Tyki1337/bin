document.addEventListener('DOMContentLoaded', () => {
    new AirDatepicker(document.getElementById('date-select'), {
        autoClose: true,
        dateFormat: 'yyyy-MM-dd',
        onSelect: async ({ formattedDate }) => {
            const response = await fetch(`/api/apod?date=${formattedDate}`);
            if (!response.ok) throw new Error("Ошибка с запросом");
            const data = await response.json();
            drawApod(data);
        }
    });

    const drawApod = (data) => {
        const container = document.getElementById('image-container');
        container.innerHTML = `
            <img id="apod-image" src="${data.url}" alt="${data.title}">
            <h2 id="apod-title">${data.title}</h2>
            <p id="apod-explanation">${data.explanation}</p>
        `;
    };
});