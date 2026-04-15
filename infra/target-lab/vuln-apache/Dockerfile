FROM httpd:2.4.49

# Enable mod_cgid and mod_cgi to allow Remote Code Execution
RUN sed -i 's/#LoadModule cgid_module/LoadModule cgid_module/g' /usr/local/apache2/conf/httpd.conf
RUN sed -i 's/#LoadModule cgi_module/LoadModule cgi_module/g' /usr/local/apache2/conf/httpd.conf

# Grant access to the root filesystem so Path Traversal isn't blocked by generic Require all denied
RUN sed -i 's/Require all denied/Require all granted/g' /usr/local/apache2/conf/httpd.conf
