/*
 * Extrae el CATÁLOGO de la base de JD Edwards (Db2 for i, AS400) — SOLO LECTURA.
 *
 * Corre en Nashorn (jjs de Java 8–14) con el controlador jt400. No se llama directo:
 * lo lanza `scripts/jde/extraer-catalogo.mjs`, que pone las variables de entorno.
 *
 * 🔴 Solo SELECT, y solo sobre catálogos y diccionarios: nunca datos de negocio.
 *    La conexión va con `access=read only` (el controlador rechaza lo que no sea SELECT)
 *    y `setReadOnly(true)`. Un único intento de login: el perfil se bloquea con intentos fallidos.
 *    Los conteos salen de las estadísticas del sistema (SYSTABLESTAT): no se recorre ninguna tabla.
 *
 * Variables: JDE_DB2_HOST, JDE_DB2_USUARIO, JDE_DB2_CLAVE, JDE_SALIDA (carpeta),
 *            JDE_ESQUEMAS (p. ej. "PRODDTA,PRODCTL"), JDE_DICCIONARIO (DD920), JDE_CONTROL (PRODCTL).
 * Salida: un .jsonl por consulta (una fila JSON por línea) y _resumen.json.
 */
var env = java.lang.System.getenv();
var salida = env.get("JDE_SALIDA");
var esquemas = String(env.get("JDE_ESQUEMAS") || "PRODDTA,PRODCTL").split(",").map(function (s) { return s.trim().toUpperCase(); });
var dicc = String(env.get("JDE_DICCIONARIO") || "DD920").toUpperCase();
var ctl = String(env.get("JDE_CONTROL") || "PRODCTL").toUpperCase();
var lista = esquemas.map(function (s) { return "'" + s.replace(/[^A-Z0-9_]/g, "") + "'"; }).join(",");

var p = new java.util.Properties();
p.setProperty("user", env.get("JDE_DB2_USUARIO"));
p.setProperty("password", env.get("JDE_DB2_CLAVE"));
p.setProperty("access", "read only");
p.setProperty("prompt", "false");
p.setProperty("naming", "sql");
p.setProperty("login timeout", "20");
java.lang.Class.forName("com.ibm.as400.access.AS400JDBCDriver");

var con;
try {
  con = java.sql.DriverManager.getConnection("jdbc:as400://" + env.get("JDE_DB2_HOST"), p);
} catch (e) {
  print("✖ No se pudo conectar (no se reintenta): " + e);
  exit(2);
}
con.setReadOnly(true);
print("✓ Conectado en solo lectura a " + env.get("JDE_DB2_HOST") + " · esquemas " + esquemas.join(", "));

var resumen = { inicio: String(new java.util.Date()), esquemas: esquemas, diccionario: dicc, control: ctl, consultas: {} };

function volcar(nombre, sql) {
  var t0 = java.lang.System.currentTimeMillis();
  var archivo = new java.io.File(salida, nombre + ".jsonl");
  var w = new java.io.BufferedWriter(new java.io.OutputStreamWriter(new java.io.FileOutputStream(archivo), "UTF-8"));
  var st = con.createStatement();
  st.setFetchSize(5000);
  var n = 0;
  try {
    if (!/^\s*(SELECT|WITH)\b/i.test(sql)) throw "solo se permiten SELECT";
    var rs = st.executeQuery(sql);
    var md = rs.getMetaData();
    var c = md.getColumnCount();
    var cols = [];
    for (var i = 1; i <= c; i++) cols.push(String(md.getColumnLabel(i)));
    while (rs.next()) {
      var o = {};
      for (var j = 1; j <= c; j++) {
        var v = rs.getString(j);
        o[cols[j - 1]] = v === null ? null : String(v).replace(/\s+$/, "");
      }
      w.write(JSON.stringify(o));
      w.write("\n");
      n++;
    }
    resumen.consultas[nombre] = { filas: n, ms: java.lang.System.currentTimeMillis() - t0 };
    print("  · " + nombre + ": " + n + " filas");
  } catch (e) {
    resumen.consultas[nombre] = { error: String(e.message || e) };
    print("  ✖ " + nombre + ": " + (e.message || e));
  } finally {
    st.close();
    w.close();
  }
}

// 1. Tablas, vistas y estadísticas (conteo y tamaño, sin recorrer nada)
volcar("tablas",
  "SELECT T.TABLE_SCHEMA, T.TABLE_NAME, T.SYSTEM_TABLE_NAME, T.TABLE_TYPE, T.TABLE_TEXT, " +
  "S.NUMBER_ROWS, S.DATA_SIZE, S.LAST_CHANGE_TIMESTAMP " +
  "FROM QSYS2.SYSTABLES T LEFT JOIN QSYS2.SYSTABLESTAT S " +
  "ON S.TABLE_SCHEMA = T.TABLE_SCHEMA AND S.TABLE_NAME = T.TABLE_NAME " +
  "WHERE T.TABLE_SCHEMA IN (" + lista + ")");

// 2. Columnas
volcar("columnas",
  "SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, ORDINAL_POSITION, DATA_TYPE, LENGTH, NUMERIC_SCALE, IS_NULLABLE, COLUMN_TEXT " +
  "FROM QSYS2.SYSCOLUMNS WHERE TABLE_SCHEMA IN (" + lista + ")");

// 3. Claves primarias y únicas
volcar("claves",
  "SELECT C.TABLE_SCHEMA, C.TABLE_NAME, C.CONSTRAINT_NAME, C.CONSTRAINT_TYPE, K.COLUMN_NAME, K.ORDINAL_POSITION " +
  "FROM QSYS2.SYSCST C JOIN QSYS2.SYSKEYCST K " +
  "ON K.CONSTRAINT_SCHEMA = C.CONSTRAINT_SCHEMA AND K.CONSTRAINT_NAME = C.CONSTRAINT_NAME " +
  "WHERE C.TABLE_SCHEMA IN (" + lista + ") AND C.CONSTRAINT_TYPE IN ('PRIMARY KEY','UNIQUE','FOREIGN KEY')");

// 4. Relaciones declaradas (si las hay)
volcar("relaciones_declaradas",
  "SELECT R.CONSTRAINT_SCHEMA, R.CONSTRAINT_NAME, R.UNIQUE_CONSTRAINT_SCHEMA, R.UNIQUE_CONSTRAINT_NAME, R.UPDATE_RULE, R.DELETE_RULE " +
  "FROM QSYS2.SYSREFCST R WHERE R.CONSTRAINT_SCHEMA IN (" + lista + ")");

// 5. Índices y sus columnas
volcar("indices",
  "SELECT I.INDEX_SCHEMA, I.INDEX_NAME, I.TABLE_SCHEMA, I.TABLE_NAME, I.IS_UNIQUE, I.INDEX_TEXT " +
  "FROM QSYS2.SYSINDEXES I WHERE I.TABLE_SCHEMA IN (" + lista + ")");
volcar("indices_columnas",
  "SELECT K.INDEX_SCHEMA, K.INDEX_NAME, K.COLUMN_NAME, K.ORDINAL_POSITION, K.ORDERING " +
  "FROM QSYS2.SYSKEYS K WHERE K.INDEX_SCHEMA IN (" + lista + ")");

// 6. Vistas: de qué tablas dependen (dependencias reales, no inferidas)
volcar("vistas",
  "SELECT TABLE_SCHEMA, TABLE_NAME, VIEW_DEFINITION FROM QSYS2.SYSVIEWS WHERE TABLE_SCHEMA IN (" + lista + ")");
volcar("vistas_dependencias",
  "SELECT VIEW_SCHEMA, VIEW_NAME, OBJECT_SCHEMA, OBJECT_NAME, OBJECT_TYPE FROM QSYS2.SYSVIEWDEP WHERE VIEW_SCHEMA IN (" + lista + ")");

// 7. Disparadores (señal de integraciones que escriben o leen al vuelo)
volcar("disparadores",
  "SELECT TRIGGER_SCHEMA, TRIGGER_NAME, EVENT_OBJECT_SCHEMA, EVENT_OBJECT_TABLE, EVENT_MANIPULATION, ACTION_TIMING " +
  "FROM QSYS2.SYSTRIGGERS WHERE EVENT_OBJECT_SCHEMA IN (" + lista + ")");

// 8. Diario (journal): define si el espejo puede leer cambios en vez de releer tablas
esquemas.forEach(function (s) {
  volcar("diario_" + s.toLowerCase(),
    "SELECT OBJNAME, JOURNALED, JOURNAL_NAME, JOURNAL_LIBRARY, OBJCREATED, LAST_USED_TIMESTAMP " +
    "FROM TABLE(QSYS2.OBJECT_STATISTICS('" + s + "', '*FILE')) X");
});

// 9. Diccionario de datos de JD Edwards (nombres de campos, en español e inglés)
volcar("dd_items", "SELECT * FROM " + dicc + ".F9200");
volcar("dd_textos", "SELECT FRDTAI, FRLNGP, FRSYR, FRDSCR FROM " + dicc + ".F9202");
volcar("dd_alfa", "SELECT FRDTAI, FRLNGP, FRSYR, FRDSCA FROM " + dicc + ".F9203 WHERE FRSCRN = ' ' OR FRSCRN = ''");
volcar("dd_specs",
  "SELECT FRDTAI, FRCLAS, FRDTAT, FRDTAS, FRCDEC, FRDRUL, FRDRO1, FRERUL, FRERO1, FRERO2, FRDVAL FROM " + dicc + ".F9210");

// 10. Códigos definidos por el usuario: nombres de los sistemas (98/SY) y de cada lista de códigos
volcar("udc_sistemas", "SELECT DRKY, DRDL01 FROM " + ctl + ".F0005 WHERE DRSY = '98' AND DRRT = 'SY'");
volcar("udc_sistemas_es", "SELECT DRLNGP, DRKY, DRDL01 FROM " + ctl + ".F0005D WHERE DRSY = '98' AND DRRT = 'SY'");
volcar("udc_tipos", "SELECT * FROM " + ctl + ".F0004");
volcar("udc_tipos_es", "SELECT * FROM " + ctl + ".F0004D");

// 11. Con qué permisos se está leyendo: quién es la sesión, qué puede PUBLIC sobre tablas centrales y si se alcanza
//     el catálogo de objetos. Es la prueba de si el «solo lectura» lo garantiza el servidor o solo la conexión.
volcar("sesion", "SELECT CURRENT_USER AS USUARIO, CURRENT_SERVER AS SERVIDOR FROM SYSIBM.SYSDUMMY1");
volcar("privilegios",
  "SELECT TABLE_SCHEMA, TABLE_NAME, GRANTEE, PRIVILEGE_TYPE FROM QSYS2.TABLE_PRIVILEGES " +
  "WHERE TABLE_SCHEMA IN (" + lista + ") AND TABLE_NAME IN ('F0101','F4211','F0911','F4101','F03B11') " +
  "AND GRANTEE IN (CURRENT_USER, 'PUBLIC')");
volcar("acceso_catalogo",
  "SELECT SYSTEM_OBJECT_SCHEMA, SYSTEM_OBJECT_NAME, AUTHORIZATION_NAME, OBJECT_AUTHORITY FROM QSYS2.OBJECT_PRIVILEGES " +
  "WHERE SYSTEM_OBJECT_SCHEMA = 'OL920' AND SYSTEM_OBJECT_NAME = 'F9860' AND OBJECT_TYPE = '*FILE' " +
  "AND AUTHORIZATION_NAME IN (CURRENT_USER, '*PUBLIC')");

resumen.fin = String(new java.util.Date());
var wr = new java.io.OutputStreamWriter(new java.io.FileOutputStream(new java.io.File(salida, "_resumen.json")), "UTF-8");
wr.write(JSON.stringify(resumen, null, 2));
wr.close();
con.close();
print("✓ Listo. Conexión cerrada.");
