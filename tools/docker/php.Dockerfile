# PHP with Apache and MySQL driver – like typical web hosting (for local tests only)
FROM php:8.3-apache
RUN docker-php-ext-install pdo_mysql \
 && sed -i 's/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf
