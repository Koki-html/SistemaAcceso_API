const app = require('./src/app');
const db = require('./src/config/database');

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        const connection = await db.getConnection();

        console.log('MySQL conectado correctamente');

        connection.release();

        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Servidor activo en el puerto ${PORT}`);
        });

    } catch (error) {
        console.error('Error al conectar con MySQL:', error.message);
    }
}

startServer();