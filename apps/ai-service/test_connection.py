
from app.database import get_connection

try:
    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("SELECT version();")
            result = cursor.fetchone()

            print("Database connected successfully!")
            print(result[0])

except Exception as error:
    print("Database connection failed!")
    print(error)