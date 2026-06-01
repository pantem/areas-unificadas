require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Area = require('./models/Area');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/areas_unificadas';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Conectado a MongoDB');

    // Upsert admin user (creates or updates password)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);

    // Upsert admin
    const existing = await User.findOne({ username: 'admin' });
    if (existing) {
      existing.password = hashedPassword;
      existing.role = 'super_admin';
      existing.active = true;
      await existing.save();
      console.log('✓ Super admin actualizado: admin / admin123');
    } else {
      const admin = new User({
        username: 'admin',
        password: hashedPassword,
        role: 'super_admin',
        active: true
      });
      await admin.save();
      console.log('✓ Super admin creado: admin / admin123');
    }

    // Upsert area users
    const areaExamples = ['Administración', 'Gastos', 'Jurídico', 'Rentas'];
    for (const area of areaExamples) {
      const username = `user_${area.toLowerCase()}`;
      const salt2 = await bcrypt.genSalt(10);
      const hp2 = await bcrypt.hash('user123', salt2);

      const exists = await User.findOne({ username });
      if (exists) {
        exists.password = hp2;
        exists.role = 'area_user';
        exists.area = area;
        exists.active = true;
        await exists.save();
        console.log(`✓ Usuario ${username} actualizado: user123 (Área: ${area})`);
      } else {
        const user = new User({
          username,
          password: hp2,
          role: 'area_user',
          area,
          active: true
        });
        await user.save();
        console.log(`✓ Usuario de área creado: ${username} / user123 (Área: ${area})`);
      }
    }

    // Seed areas
    const allAreas = ['Administración', 'Gastos', 'Jurídico', 'Rentas'];
    for (const name of allAreas) {
      const exists = await Area.findOne({ name });
      if (!exists) {
        await Area.create({ name });
        console.log(`✓ Área creada: ${name}`);
      } else {
        console.log(`- Área ya existe: ${name}`);
      }
    }

    console.log('\n--- Seed completado ---');
    console.log('Usuarios disponibles:');
    console.log('  admin / admin123 (super_admin)');
    console.log('  user_administración / user123 (Área: Administración)');
    console.log('  user_gastos / user123 (Área: Gastos)');
    console.log('  user_jurídico / user123 (Área: Jurídico)');
    console.log('  user_rentas / user123 (Área: Rentas)');

    process.exit(0);
  } catch (err) {
    console.error('Error en seed:', err);
    process.exit(1);
  }
}

seed();