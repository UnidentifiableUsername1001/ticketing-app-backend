import { connectToDataBase } from './config/db.js';
import portfinder from 'portfinder';
import { app } from './app.js';
import dotenv from 'dotenv';
dotenv.config();

portfinder.basePort = process.env.PORT || 3000;

connectToDataBase().then(() => {
    console.log('Connected to DB');
}).catch((e) => console.error('Failed to connect to DB', e));

portfinder.getPort((err, port) => {
    if (err) {
        console.error("Error finding available port: ", err);
    }

    app.listen(port, () => {
        console.log(`Server running on port ${port}`);
    });
});