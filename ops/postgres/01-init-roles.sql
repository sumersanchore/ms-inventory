\getenv migrator_password INV_MIGRATOR_PASSWORD
\getenv app_password INV_APP_PASSWORD
CREATE ROLE inv_migrator LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'migrator_password';
CREATE ROLE inv_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'app_password';
GRANT CREATE ON DATABASE ms_inventory_dev TO inv_migrator;
CREATE DATABASE ms_inventory_test OWNER inv_migrator;
