import mysql from 'mysql2/promise'
import { config } from './config.js'

const { ssl, ...dbConfig } = config.db

export const pool = mysql.createPool({
  ...dbConfig,
  ssl: ssl ? { minVersion: 'TLSv1.2' } : undefined,
  waitForConnections: true,
  connectionLimit: 10
})
